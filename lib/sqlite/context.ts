import { fillText } from "@handijitcom/app-kit";
import { isCalendarDate } from "@handijitcom/data";
import type { FieldIssue } from "@handijitcom/data";
import { createStore, readCompany } from "@handijitcom/data/sqlite";
import type {
  DataContext,
  SqlConnection,
  SqlValue,
  Store,
} from "@handijitcom/data/sqlite";
import { instantToZonedTime } from "@handijitcom/date";
import { isAssetError } from "@handijitcom/domain-asset";
import type { AssetService } from "@handijitcom/domain-asset/sqlite";

import {
  DEFAULT_WARN_DAYS,
  invalidFields,
  mergeVehicleTexts,
  VehicleError,
  vehicleError,
} from "@handijitcom/domain-vehicle";
import type {
  Ref,
  VehicleErrorCode,
  VehicleRefusal,
  VehicleTextOverrides,
  VehicleTexts,
} from "@handijitcom/domain-vehicle";

import { VEHICLE_TABLES } from "./tables";

/** Options of `createVehicleService`. */
type VehicleServiceOptions = {
  /**
   * The program's asset registry over the same data context (`@handijitcom/domain-asset`'s
   * `createAssetService`, with the engine's hooks): a card's object is written through it, in
   * the same transaction.
   */
  asset: AssetService;
  /** The program's words over `VEHICLE_TEXTS`. */
  texts?: VehicleTextOverrides;
  /**
   * The company's IANA time zone for "today"; default the file's company record
   * (`data_company.time_zone`), else `Europe/Istanbul`.
   */
  timeZone?: string;
  /** The days before an end day the expiring list starts; default 30. */
  warnDays?: number;
  /**
   * True once a record's damage marks may no longer change: its slip was printed or signed. Its
   * marks are then neither added, changed nor removed; a repair still closes them. Default never.
   */
  isDamageFinal?: (source: Ref) => boolean;
};

/** What every part of the service shares. */
type Internals = {
  readonly data: DataContext;
  readonly db: SqlConnection;
  readonly asset: AssetService;
  readonly texts: VehicleTexts;
  readonly warnDays: number;
  readonly profiles: Store;
  readonly damageMarks: Store;
  readonly isDamageFinal: (source: Ref) => boolean;
  /** One row of a query, or undefined. */
  readonly get: <T>(sql: string, ...params: SqlValue[]) => T | undefined;
  /** Every row of a query. */
  readonly all: <T>(sql: string, ...params: SqlValue[]) => T[];
  /** A refusal with its sentence and `details.reason`. */
  readonly fail: (
    reason: Exclude<VehicleRefusal, "invalid">,
    field?: string
  ) => never;
  /** Throws the collected issues as one `INVALID`, when there are any. */
  readonly refuseAll: (issues: readonly FieldIssue[]) => void;
  /** The version a change was read at; refused (`INVALID`) when missing. */
  readonly versionOf: (given: number | undefined) => number;
  /** The company's today. */
  readonly today: () => string;
};

/** Where a check writes what it found. */
type Issues = FieldIssue[];

const makeInternals = (
  data: DataContext,
  options: VehicleServiceOptions
): Internals => {
  const texts = mergeVehicleTexts(options.texts);
  const { db } = data;
  const timeZone =
    options.timeZone ?? readCompany(data)?.time_zone ?? "Europe/Istanbul";
  const fail = (
    reason: Exclude<VehicleRefusal, "invalid">,
    field?: string
  ): never => {
    throw vehicleError(texts, reason, field);
  };
  return {
    data,
    db,
    asset: options.asset,
    texts,
    warnDays: options.warnDays ?? DEFAULT_WARN_DAYS,
    profiles: createStore(data, VEHICLE_TABLES.profile),
    damageMarks: createStore(data, VEHICLE_TABLES.damageMark),
    isDamageFinal: options.isDamageFinal ?? (() => false),
    get: <T>(sql: string, ...params: SqlValue[]) =>
      db.prepare(sql).get(...params) as T | undefined,
    all: <T>(sql: string, ...params: SqlValue[]) =>
      db.prepare(sql).all(...params) as T[],
    fail,
    refuseAll: (issues) => {
      if (issues.length > 0)
        throw invalidFields(issues, texts.common.saveFailed);
    },
    versionOf: (given) => given ?? fail("common.versionRequired", "version"),
    today: () => instantToZonedTime(Date.parse(data.now()), { timeZone }).date,
  };
};

/** Trimmed text; adds `long` past `max`. */
const checkText = (
  issues: Issues,
  field: string,
  value: string,
  max: number,
  long: string
): string => {
  const text = value.trim();
  if (text.length > max)
    issues.push({ field, message: fillText(long, { max }) });
  return text;
};

/** A whole number in a range, or null; adds an issue otherwise. */
const checkInteger = (
  x: Internals,
  issues: Issues,
  field: string,
  value: number | null,
  { min, max, label }: { min: number; max: number; label: string }
): number | null => {
  if (value === null) return null;
  if (Number.isSafeInteger(value) && value >= min && value <= max) return value;
  issues.push({
    field,
    message: fillText(x.texts.common.wholeNumber, { label, min, max }),
  });
  return null;
};

/** A calendar day (`YYYY-MM-DD`) or null; adds an issue otherwise. */
const checkDate = (
  x: Internals,
  issues: Issues,
  field: string,
  value: string | null
): string | null => {
  if (value === null || isCalendarDate(value)) return value;
  issues.push({ field, message: x.texts.common.dateInvalid });
  return null;
};

// The asset registry names an object's identity fields `code` and `secondCode`; a vehicle form
// names them `plate` and `vin`.
const ASSET_FIELDS: Readonly<Record<string, string>> = {
  code: "plate",
  secondCode: "vin",
};

/**
 * Runs a write of the asset registry and gives its refusal as a `VehicleError` with the vehicle
 * form's field names and the registry's `details` (its `reason`); anything else goes through as
 * it is.
 */
const throughAsset = <T>(write: () => T): T => {
  try {
    return write();
  } catch (error) {
    if (!isAssetError(error)) throw error;
    throw new VehicleError(error.message, error.code as VehicleErrorCode, {
      fields: error.fields.map((issue) => ({
        field: ASSET_FIELDS[issue.field] ?? issue.field,
        message: issue.message,
      })),
      details: error.details,
    });
  }
};

/** The SQL condition and parameters of a branch scope (`branchIds`) over `o.branch_id`. */
const branchScope = (
  branchIds: readonly string[] | null | undefined
): { sql: string[]; params: SqlValue[] } =>
  branchIds === null || branchIds === undefined
    ? { sql: [], params: [] }
    : {
        sql: [
          branchIds.length === 0
            ? "o.branch_id IS NULL"
            : `(o.branch_id IS NULL OR o.branch_id IN (${branchIds.map(() => "?").join(", ")}))`,
        ],
        params: [...branchIds],
      };

export {
  branchScope,
  checkDate,
  checkInteger,
  checkText,
  makeInternals,
  throughAsset,
};
export type { Internals, Issues, VehicleServiceOptions };
