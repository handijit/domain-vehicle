import { fillText } from "@handijitcom/app-kit";
import { searchText, uniqueKey } from "@handijitcom/data";
import type { Row } from "@handijitcom/data";
import type { SqlValue } from "@handijitcom/data/sqlite";
import type {
  AssetType,
  AssetTypeId,
  ObjectDetail,
  ObjectId,
  ObjectStatus,
  TypeSchema,
} from "@handijitcom/domain-asset";
import { addDays } from "@handijitcom/date";

import {
  DEFAULT_TYPE_CODE,
  EXPIRY_KINDS,
  expiryOf,
  formatPlate,
  LIMITS,
  plateKey,
  validateVehicleIdentity,
  VEHICLE_BODIES,
  VehicleError,
  vehicleTypeSchema,
} from "@handijitcom/domain-vehicle";
import type {
  ExpiringInput,
  ExpiringRow,
  Expiry,
  ExpiryKind,
  PlateKind,
  ProfileId,
  Vehicle,
  VehicleBody,
  VehicleIdentity,
  VehicleIdentityInput,
  VehicleInput,
  VehicleListInput,
  VehicleListRow,
  VehiclePage,
  VehicleProfile,
} from "@handijitcom/domain-vehicle";

import {
  branchScope,
  checkDate,
  checkInteger,
  checkText,
  throughAsset,
} from "./context";
import type { Internals, Issues } from "./context";

/** The vehicle cards (`createVehicleService(...).vehicles`). */
type VehiclesPart = {
  /**
   * Installs the asset type vehicle cards stand on (`vehicleTypeSchema`: plate, chassis number,
   * odometer), idempotently, through the asset registry; `overrides` adds the sector's fields.
   */
  readonly defineType: (
    code?: string,
    overrides?: Partial<TypeSchema>
  ) => AssetType;
  /** Checks a plate and a chassis number (`vehicle.validate`) with the program's sentences. */
  readonly validate: (input: VehicleIdentityInput) => VehicleIdentity;
  /**
   * Saves a card and its object in one transaction: the plate checked by its kind and kept as
   * the object's code, the chassis number as its second code, the name, branch and custom values
   * on the object, the make, model, model year, colour and end days on the card. A change needs
   * the card's `version`; it moves when only the object changed, too. Answers the card's id.
   */
  readonly save: (input: VehicleInput) => ProfileId;
  /** A card with its object; null when either is gone. */
  readonly get: (id: ProfileId) => Vehicle | null;
  /** The card of an object; null when it has none. */
  readonly byObject: (objectId: ObjectId) => Vehicle | null;
  /** The card whose plate is the one typed (spaces and case aside); null when none. */
  readonly findByPlate: (plate: string) => VehicleListRow | null;
  /** A page of cards by plate; with `query`, those whose plate, chassis number or words match. */
  readonly list: (input?: VehicleListInput) => VehiclePage;
  /**
   * The end days within `withinDays` of `on` and every past one, soonest first: the inspection,
   * traffic insurance and casco reminders.
   */
  readonly expiring: (input?: ExpiringInput) => ExpiringRow[];
  /**
   * Soft-deletes a card and its object (the asset registry's removal, with the engine's veto);
   * both come back with the data's undo.
   */
  readonly remove: (id: ProfileId, version: number) => void;
};

const COLUMNS: Readonly<Record<ExpiryKind, string>> = {
  inspection: "inspection_due_on",
  traffic_insurance: "traffic_insurance_ends_on",
  casco: "casco_ends_on",
};

const LIST_SQL = `SELECT p.*, o.type_id, o.code AS object_code, o.second_code, o.name AS object_name,
  o.status AS object_status, o.branch_id
  FROM vehicle_profile p JOIN asset_object o ON o.id = p.object_id`;

const LIVE = ["p.deleted_at IS NULL", "o.deleted_at IS NULL"];

/** A `LIKE` pattern that finds `text` anywhere, its wildcards taken literally. */
const contains = (text: string): string =>
  `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

const toProfile = (row: Row): VehicleProfile => ({
  id: row.id as ProfileId,
  version: row.version as number,
  objectId: row.object_id as ObjectId,
  plateKind: row.plate_kind as PlateKind,
  make: row.make as string,
  model: row.model as string,
  modelYear: row.model_year as number | null,
  color: row.color as string,
  bodyType: row.body_type as VehicleBody | null,
  inspectionDueOn: row.inspection_due_on as string | null,
  trafficInsuranceEndsOn: row.traffic_insurance_ends_on as string | null,
  cascoEndsOn: row.casco_ends_on as string | null,
  createdAt: row.created_at as string,
  updatedAt: row.updated_at as string,
});

const createVehicles = (x: Internals): VehiclesPart => {
  const words = x.texts.vehicles;
  const store = x.profiles;

  const expiriesOf = (row: Row, today: string): Expiry[] =>
    EXPIRY_KINDS.flatMap((kind) => {
      const endsOn = row[COLUMNS[kind]] as string | null;
      return endsOn === null
        ? []
        : [{ kind, endsOn, ...expiryOf(endsOn, today, x.warnDays) }];
    });

  const toRow = (row: Row, today: string): VehicleListRow => {
    const code = row.object_code as string;
    return {
      ...toProfile(row),
      typeId: row.type_id as AssetTypeId,
      plate: formatPlate(code),
      plateKey: plateKey(code),
      vin: row.second_code as string | null,
      name: row.object_name as string,
      status: row.object_status as ObjectStatus,
      branchId: row.branch_id as string | null,
      expiries: expiriesOf(row, today),
    };
  };

  const rows = (
    where: readonly string[],
    params: readonly SqlValue[],
    tail = ""
  ): Row[] =>
    x.all<Row>(
      `${LIST_SQL} WHERE ${[...LIVE, ...where].join(" AND ")} ${tail}`,
      ...params
    );

  // The rows come with a live object only, so the registry always has it.
  const detail = (row: Row | undefined): Vehicle | null =>
    row === undefined
      ? null
      : {
          ...toRow(row, x.today()),
          object: x.asset.objects.get(
            row.object_id as ObjectId
          ) as ObjectDetail,
        };

  const liveProfileOf = (objectId: string): Row | undefined =>
    x.get<Row>(
      "SELECT * FROM vehicle_profile WHERE object_id = ? AND deleted_at IS NULL",
      objectId
    );

  const validate = (input: VehicleIdentityInput): VehicleIdentity =>
    validateVehicleIdentity(input, x.texts);

  /** Refuses a plate or a chassis number another object of the type already has. */
  const refuseTaken = (
    typeId: AssetTypeId,
    objectId: ObjectId | null,
    identity: VehicleIdentity
  ): void => {
    const holderOf = (column: string, key: string | null): Row | undefined =>
      key === null
        ? undefined
        : x.get<Row>(
            `SELECT id, code FROM asset_object WHERE type_id = ? AND ${column} = ?
             AND deleted_at IS NULL AND id IS NOT ? LIMIT 1`,
            typeId,
            uniqueKey(key),
            objectId
          );
    const isVinUnique =
      x.asset.objectTypes.get(typeId)?.identity.second?.unique === true;
    const taken = (
      [
        ["plate", "plateTaken", holderOf("code_key", identity.plateKey)],
        [
          "vin",
          "vinTaken",
          isVinUnique ? holderOf("second_code_key", identity.vin) : undefined,
        ],
      ] as const
    ).flatMap(([field, reason, holder]) =>
      holder === undefined
        ? []
        : [
            {
              reason,
              objectId: holder["id"] as string,
              issue: {
                field,
                message: fillText(words[reason], {
                  plate: formatPlate(holder["code"] as string),
                }),
              },
            },
          ]
    );
    const [first] = taken;
    if (first !== undefined)
      throw new VehicleError(first.issue.message, "CONFLICT", {
        fields: taken.map(({ issue }) => issue),
        details: {
          reason: `vehicles.${first.reason}`,
          objectId: first.objectId,
        },
      });
  };

  const save = (input: VehicleInput): ProfileId =>
    x.data.transaction(() => {
      const row =
        input.id === null
          ? undefined
          : (store.get(input.id) ?? x.fail("vehicles.notFound"));
      const version = row === undefined ? null : x.versionOf(input.version);
      const issues: Issues = [];
      // The card's object: its own, the one named, or a new one of `typeId`.
      let objectId: ObjectId | null =
        (row?.object_id as ObjectId | undefined) ?? input.objectId ?? null;
      if (
        row !== undefined &&
        input.objectId !== undefined &&
        input.objectId !== null &&
        input.objectId !== row.object_id
      )
        issues.push({ field: "objectId", message: words.objectFixed });
      const object = objectId === null ? null : x.asset.objects.get(objectId);
      if (objectId !== null && object === null)
        x.fail("vehicles.objectNotFound", "objectId");
      if (
        row === undefined &&
        objectId !== null &&
        liveProfileOf(objectId) !== undefined
      )
        issues.push({ field: "objectId", message: words.objectTaken });
      if (object === null && input.typeId === undefined)
        issues.push({ field: "typeId", message: words.typeRequired });
      const stored = (column: string, fallback: unknown): unknown =>
        row === undefined ? fallback : row[column];
      const plateKind =
        input.plateKind ?? (stored("plate_kind", "tr") as PlateKind);
      // The plate is checked when it is typed, when its kind changes and for a new object.
      const checkPlate =
        object === null ||
        input.plate !== undefined ||
        input.plateKind !== undefined;
      const identity = validate({
        ...(checkPlate ? { plate: input.plate ?? object?.code ?? "" } : {}),
        plateKind,
        ...(input.vin === undefined ? {} : { vin: input.vin }),
      });
      issues.push(...identity.issues);
      const make = checkText(
        issues,
        "make",
        input.make ?? (stored("make", "") as string),
        LIMITS.make,
        words.makeTooLong
      );
      const model = checkText(
        issues,
        "model",
        input.model ?? (stored("model", "") as string),
        LIMITS.model,
        words.modelTooLong
      );
      const color = checkText(
        issues,
        "color",
        input.color ?? (stored("color", "") as string),
        LIMITS.color,
        words.colorTooLong
      );
      const bodyType =
        input.bodyType === undefined
          ? (stored("body_type", null) as VehicleBody | null)
          : input.bodyType;
      if (bodyType !== null && !VEHICLE_BODIES.includes(bodyType))
        issues.push({ field: "bodyType", message: words.bodyInvalid });
      const thisYear = Number(x.today().slice(0, 4));
      const modelYear = checkInteger(
        x,
        issues,
        "modelYear",
        input.modelYear === undefined
          ? (stored("model_year", null) as number | null)
          : input.modelYear,
        {
          min: LIMITS.firstModelYear,
          max: thisYear + 1,
          label: words.modelYear,
        }
      );
      const date = (field: keyof VehicleInput, column: string) => {
        const kept = stored(column, null) as string | null;
        const given = input[field] as string | null | undefined;
        // A day on the card already never blocks a save of something else.
        if (given === undefined || given === kept) return kept;
        const day = checkDate(x, issues, field, given);
        if (day === null) return null;
        const year = Number(day.slice(0, 4));
        const min = LIMITS.firstExpiryYear;
        const max = thisYear + LIMITS.expiryYearsAhead;
        if (year < min || year > max)
          issues.push({
            field,
            message: fillText(x.texts.common.dateYear, { min, max }),
          });
        return day;
      };
      const inspection = date("inspectionDueOn", "inspection_due_on");
      const insurance = date(
        "trafficInsuranceEndsOn",
        "traffic_insurance_ends_on"
      );
      const casco = date("cascoEndsOn", "casco_ends_on");
      x.refuseAll(issues);
      const touchesObject =
        object === null ||
        checkPlate ||
        input.vin !== undefined ||
        input.name !== undefined ||
        input.branchId !== undefined ||
        input.custom !== undefined;
      if (touchesObject)
        refuseTaken(
          object?.typeId ?? (input.typeId as AssetTypeId),
          objectId,
          identity
        );
      if (touchesObject)
        objectId = throughAsset(() =>
          x.asset.objects.save({
            id: objectId,
            ...(object === null ? {} : { version: object.version }),
            typeId: object?.typeId ?? (input.typeId as AssetTypeId),
            code: identity.plateKey ?? (object?.code as string),
            ...(input.vin === undefined ? {} : { secondCode: identity.vin }),
            ...(input.name === undefined ? {} : { name: input.name }),
            ...(input.branchId === undefined
              ? {}
              : { branchId: input.branchId }),
            ...(input.custom === undefined ? {} : { custom: input.custom }),
          })
        );
      // A change of the object alone moves the card's version too (the lock of the whole card).
      const objectChanged =
        row !== undefined &&
        x.asset.objects.get(objectId as ObjectId)?.version !== object?.version;
      const columns = {
        object_id: objectId,
        plate_kind: plateKind,
        make,
        model,
        model_year: modelYear,
        color,
        body_type: bodyType,
        inspection_due_on: inspection,
        traffic_insurance_ends_on: insurance,
        casco_ends_on: casco,
      };
      const saved =
        row === undefined
          ? store.insert(columns)
          : store.update(row.id as string, version as number, {
              ...columns,
              object_changes:
                (row.object_changes as number) + (objectChanged ? 1 : 0),
            });
      return saved.id as ProfileId;
    });

  const get = (id: ProfileId): Vehicle | null =>
    detail(rows(["p.id = ?"], [id])[0]);

  const byObject = (objectId: ObjectId): Vehicle | null =>
    detail(rows(["p.object_id = ?"], [objectId])[0]);

  const findByPlate = (plate: string): VehicleListRow | null => {
    const key = uniqueKey(plateKey(plate));
    if (key === "") return null;
    const row = rows(
      ["o.code_key = ?"],
      [key],
      "ORDER BY p.created_at LIMIT 1"
    )[0];
    return row === undefined ? null : toRow(row, x.today());
  };

  const list = (input: VehicleListInput = {}): VehiclePage => {
    const where: string[] = [];
    const params: SqlValue[] = [];
    const scope = branchScope(input.branchIds);
    where.push(...scope.sql);
    params.push(...scope.params);
    const query = (input.query ?? "").trim();
    if (query !== "") {
      // A typed plate or chassis number is matched without its spaces; a word of the card by the
      // search column. Text that is neither (only punctuation) matches nothing.
      const key = uniqueKey(plateKey(query));
      const words = searchText(query);
      const matches: string[] = [];
      if (key !== "") {
        matches.push(
          "o.code_key LIKE ? ESCAPE '\\'",
          "o.second_code_key LIKE ? ESCAPE '\\'"
        );
        params.push(contains(key), contains(key));
      }
      if (words !== "") {
        matches.push("p.search LIKE ? ESCAPE '\\'");
        params.push(contains(words));
      }
      where.push(matches.length === 0 ? "0" : `(${matches.join(" OR ")})`);
    }
    const total = (
      x.get<{ total: number }>(
        `SELECT count(*) AS total FROM vehicle_profile p JOIN asset_object o ON o.id = p.object_id
          WHERE ${[...LIVE, ...where].join(" AND ")}`,
        ...params
      ) as { total: number }
    ).total;
    const limit = Math.min(
      Math.max(Math.trunc(input.limit ?? 100), 1),
      LIMITS.listLimit
    );
    const offset = Math.max(Math.trunc(input.offset ?? 0), 0);
    const today = x.today();
    return {
      rows: rows(
        where,
        [...params, limit, offset],
        "ORDER BY o.code_key, p.id LIMIT ? OFFSET ?"
      ).map((row) => toRow(row, today)),
      total,
    };
  };

  const expiring = (input: ExpiringInput = {}): ExpiringRow[] => {
    const on = input.on ?? x.today();
    const issues: Issues = [];
    checkDate(x, issues, "on", on);
    const within = checkInteger(
      x,
      issues,
      "withinDays",
      input.withinDays ?? x.warnDays,
      { min: 0, max: LIMITS.warnDays, label: words.warnDays }
    );
    x.refuseAll(issues);
    const until = addDays(on, within as number);
    const scope = branchScope(input.branchIds);
    const kinds = input.kinds ?? EXPIRY_KINDS;
    const found = EXPIRY_KINDS.filter((kind) => kinds.includes(kind)).flatMap(
      (kind) =>
        rows(
          [
            `p.${COLUMNS[kind]} IS NOT NULL`,
            `p.${COLUMNS[kind]} <= ?`,
            ...scope.sql,
          ],
          [until, ...scope.params]
        ).map((row): ExpiringRow => {
          const endsOn = row[COLUMNS[kind]] as string;
          return {
            kind,
            endsOn,
            ...expiryOf(endsOn, on, within as number),
            profileId: row.id as ProfileId,
            objectId: row.object_id as ObjectId,
            plate: formatPlate(row.object_code as string),
            make: row.make as string,
            model: row.model as string,
            branchId: row.branch_id as string | null,
          };
        })
    );
    return found.sort(
      (a, b) =>
        a.endsOn.localeCompare(b.endsOn) ||
        a.plate.localeCompare(b.plate) ||
        EXPIRY_KINDS.indexOf(a.kind) - EXPIRY_KINDS.indexOf(b.kind)
    );
  };

  const remove = (id: ProfileId, version: number): void =>
    x.data.transaction(() => {
      const row = store.get(id) ?? x.fail("vehicles.notFound");
      store.remove(id, version);
      const object = x.asset.objects.get(row.object_id as ObjectId);
      if (object !== null)
        throughAsset(() => {
          x.asset.objects.remove(object.id, object.version);
        });
    });

  const defineType = (
    code: string = DEFAULT_TYPE_CODE,
    overrides: Partial<TypeSchema> = {}
  ): AssetType =>
    x.asset.objectTypes.define(code, vehicleTypeSchema(overrides, x.texts));

  return {
    defineType,
    validate,
    save,
    get,
    byObject,
    findByPlate,
    list,
    expiring,
    remove,
  };
};

export { createVehicles };
export type { VehiclesPart };
