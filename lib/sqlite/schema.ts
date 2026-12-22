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
 * Step 1, the vehicle card (declared in `VEHICLE_TABLES`).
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

/**
 * Step 2: the vehicle's body type and its damage marks. Nothing of step 1 changes: a card of
 * before has no body type.
 *
 * - `source_type` + `source_id` is the record a mark was found at (ORTAK §2): `trip.handover`.
 * - `part_code`, `kind` and `size` are checked by the service, not here: a later version may know
 *   more of them, and SQLite cannot widen a check.
 * - A point is whole: a view with both coordinates, or none of the three.
 * - A mark closed by a later paint state of its panel names that mark (`replaced_by_id`); one
 *   closed without it was repaired.
 */
const VEHICLE_DAMAGE_SQL = `
ALTER TABLE vehicle_profile ADD COLUMN body_type TEXT CHECK (body_type IS NULL OR length(body_type) BETWEEN 1 AND 40);
CREATE TABLE vehicle_damage_mark (
  ${COMMON_COLUMNS_SQL},
  object_id TEXT NOT NULL REFERENCES asset_object (id),
  source_type TEXT NOT NULL CHECK (length(source_type) BETWEEN 3 AND 64),
  source_id TEXT NOT NULL CHECK (length(source_id) = 36),
  part_code TEXT NOT NULL CHECK (length(part_code) BETWEEN 1 AND 40),
  kind TEXT NOT NULL CHECK (length(kind) BETWEEN 1 AND 40),
  size TEXT CHECK (size IS NULL OR length(size) BETWEEN 1 AND 40),
  thickness_um INTEGER CHECK (thickness_um BETWEEN 0 AND 2000),
  point_view TEXT CHECK (point_view IS NULL OR length(point_view) BETWEEN 1 AND 40),
  point_x INTEGER CHECK (point_x BETWEEN 0 AND 1000),
  point_y INTEGER CHECK (point_y BETWEEN 0 AND 1000),
  note TEXT NOT NULL DEFAULT '',
  found_at TEXT NOT NULL CHECK (length(found_at) = 24),
  closed_at TEXT CHECK (closed_at IS NULL OR closed_at >= found_at),
  close_note TEXT NOT NULL DEFAULT '',
  replaced_by_id TEXT REFERENCES vehicle_damage_mark (id),
  CHECK ((point_view IS NULL) = (point_x IS NULL) AND (point_x IS NULL) = (point_y IS NULL)),
  CHECK (replaced_by_id IS NULL OR closed_at IS NOT NULL)
);
CREATE INDEX vehicle_damage_mark_object_idx ON vehicle_damage_mark (object_id, found_at) WHERE deleted_at IS NULL;
CREATE INDEX vehicle_damage_mark_source_idx ON vehicle_damage_mark (source_type, source_id) WHERE deleted_at IS NULL;
CREATE INDEX vehicle_damage_mark_replaced_idx ON vehicle_damage_mark (replaced_by_id) WHERE replaced_by_id IS NOT NULL;
`;

/** Every step, in order. */
const VEHICLE_SCHEMA_STEPS: readonly ModuleStep[] = Object.freeze([
  VEHICLE_SCHEMA_SQL,
  VEHICLE_DAMAGE_SQL,
]);

/** The version this package's service expects. */
const VEHICLE_SCHEMA_VERSION = VEHICLE_SCHEMA_STEPS.length;

/** Options of `migrateVehicleSchema`. */
type MigrateVehicleOptions = {
  /** The host's transaction helper; default savepoints, which nest in the host's transaction. */
  transaction?: Transaction;
};

/**
 * Brings the module's tables to `VEHICLE_SCHEMA_VERSION` with `@handijitcom/data`'s module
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

/** The version of the module's tables in `db` (0: none). Reads only. */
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
