import {
  COMMON_COLUMNS_SQL,
  migrateModule,
  moduleSchemaVersion,
  SEARCH_COLUMN_SQL,
} from "@handijitcom/data/sqlite";
import type {
  ModuleStep,
  SqlConnection,
  Transaction,
} from "@handijitcom/data/sqlite";

import { VEHICLE_TABLES } from "./tables";

/**
 * The module's table (declared in `VEHICLE_TABLES`), in one step: the first version.
 *
 * - The card carries the common columns (ORTAK §3): a UUIDv7 `id`, `version`, ISO 8601
 *   `created_at` and `updated_at`, `deleted_at`.
 * - A card points at its `asset_object` (`@handijitcom/domain-asset` is a dependency of this
 *   module), one live card per object. The plate and the chassis number are the object's code
 *   and second code (their folded keys are the object's `code_key` and `second_code_key`): they
 *   are not repeated here.
 * - `object_changes` counts the saves that changed only the card's object, so the card's
 *   `version` moves with them (the optimistic lock of the whole card).
 * - A model year is 1900 to 9999 (the service checks next year); an end day is `YYYY-MM-DD`.
 */
const VEHICLE_SCHEMA_SQL = `
CREATE TABLE vehicle_profile (
  ${COMMON_COLUMNS_SQL},
  object_id TEXT NOT NULL REFERENCES asset_object (id),
  plate_kind TEXT NOT NULL DEFAULT 'tr' CHECK (plate_kind IN ('tr', 'other')),
  make TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  model_year INTEGER CHECK (model_year BETWEEN 1900 AND 9999),
  color TEXT NOT NULL DEFAULT '',
  inspection_due_on TEXT CHECK (inspection_due_on IS NULL OR length(inspection_due_on) = 10),
  traffic_insurance_ends_on TEXT CHECK (traffic_insurance_ends_on IS NULL OR length(traffic_insurance_ends_on) = 10),
  casco_ends_on TEXT CHECK (casco_ends_on IS NULL OR length(casco_ends_on) = 10),
  object_changes INTEGER NOT NULL DEFAULT 0 CHECK (object_changes >= 0),
  ${SEARCH_COLUMN_SQL}
);
CREATE UNIQUE INDEX vehicle_profile_object_idx ON vehicle_profile (object_id) WHERE deleted_at IS NULL;
CREATE INDEX vehicle_profile_inspection_idx ON vehicle_profile (inspection_due_on) WHERE deleted_at IS NULL AND inspection_due_on IS NOT NULL;
CREATE INDEX vehicle_profile_insurance_idx ON vehicle_profile (traffic_insurance_ends_on) WHERE deleted_at IS NULL AND traffic_insurance_ends_on IS NOT NULL;
CREATE INDEX vehicle_profile_casco_idx ON vehicle_profile (casco_ends_on) WHERE deleted_at IS NULL AND casco_ends_on IS NOT NULL;
`;

/** Every step, in order: one, the first version. */
const VEHICLE_SCHEMA_STEPS: readonly ModuleStep[] = Object.freeze([
  VEHICLE_SCHEMA_SQL,
]);

/** The version this package's service expects. */
const VEHICLE_SCHEMA_VERSION = VEHICLE_SCHEMA_STEPS.length;

/** Options of `migrateVehicleSchema`. */
type MigrateVehicleOptions = {
  /** The host's transaction helper; default savepoints, which nest in the host's transaction. */
  transaction?: Transaction;
};

/**
 * Brings the module's table to `VEHICLE_SCHEMA_VERSION` with `@handijitcom/data`'s module
 * migration (`migrateModule`, version in `vehicle_schema`), inside one transaction. Idempotent.
 * Call it after `migrateDataTables` and `@handijitcom/domain-asset`'s `migrateAssetSchema`. A
 * database newer than this package throws data's `SchemaTooNewError` instead of being changed.
 */
const migrateVehicleSchema = (
  db: SqlConnection,
  { transaction }: MigrateVehicleOptions = {}
): { from: number; to: number } =>
  migrateModule(db, {
    name: "vehicle",
    steps: VEHICLE_SCHEMA_STEPS,
    ...(transaction === undefined ? {} : { transaction }),
  });

/**
 * The module as an engine's migration chain takes it (`@handijitcom/engine-kit`'s
 * `defineEngineModule`): its name, layer, tables and steps, after `asset` (a card's object).
 * `vehicle_schema`, the version table, is among the tables.
 */
const VEHICLE_MODULE = Object.freeze({
  name: "vehicle",
  layer: "domain",
  tables: Object.freeze(Object.values(VEHICLE_TABLES)),
  steps: VEHICLE_SCHEMA_STEPS,
  after: Object.freeze(["asset"]),
} as const);

/** The version of the module's table in `db` (0: none). Reads only. */
const vehicleSchemaVersion = (db: SqlConnection): number =>
  moduleSchemaVersion(db, "vehicle");

export {
  migrateVehicleSchema,
  VEHICLE_MODULE,
  VEHICLE_SCHEMA_SQL,
  VEHICLE_SCHEMA_STEPS,
  VEHICLE_SCHEMA_VERSION,
  vehicleSchemaVersion,
};
export type { MigrateVehicleOptions };
