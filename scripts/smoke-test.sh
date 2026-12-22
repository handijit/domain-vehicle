#!/bin/sh
# The gate measures the source; this measures the tarball a consumer installs. It packs the built
# package, installs the tarball into an empty project with its peers from npm, loads every entry
# by its published name as an ES module and as CommonJS, and runs real work through each: a
# migrated file where the vehicle type is installed, a car saved and found by its plate typed
# with hyphens, its inspection on the expiring list, a change without its version refused
# with its reason, and a damage recorded and drawn. Run it after `npm run build`. Network access
# is needed for the peers.
set -e

ROOT="$(pwd)"
TARBALL="$ROOT/$(npm pack --silent | tail -n 1)"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"; rm -f "$TARBALL"' EXIT
cd "$WORK"
npm init -y >/dev/null
npx --prefix "$ROOT" handijit-smoke-install "$ROOT" --tarball "$TARBALL" @handijitcom/app-kit \
  @handijitcom/data @handijitcom/date @handijitcom/domain-asset @handijitcom/domain-custom-field \
  @handijitcom/recurrence @handijitcom/tr @handijitcom/ui react react-dom

test -f node_modules/@handijitcom/domain-vehicle/build/styles.css

cat > esm.mjs <<'JS'
import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import { migrateCustomFieldSchema, registerCustomFieldFunctions } from "@handijitcom/domain-custom-field/sqlite";
import { createAssetService, migrateAssetSchema } from "@handijitcom/domain-asset/sqlite";
import { DAMAGE_MARK_ENTITY, damageSketchImage, isVehicleError } from "@handijitcom/domain-vehicle";
import { createVehicleService, migrateVehicleSchema } from "@handijitcom/domain-vehicle/sqlite";
import { DamageEditor } from "@handijitcom/domain-vehicle/react";

const db = new DatabaseSync(":memory:");
migrateDataTables(db);
migrateCustomFieldSchema(db);
registerCustomFieldFunctions(db);
migrateAssetSchema(db);
migrateVehicleSchema(db);
const data = createDataContext(db, { now: () => Date.parse("2026-11-12T07:00:00.000Z") });
const asset = createAssetService(data);
const { vehicles, damage } = createVehicleService(data, { asset });
const type = vehicles.defineType();
const id = vehicles.save({ id: null, typeId: type.id, plate: "34 abc 123", inspectionDueOn: "2026-12-01" });
let reason;
try {
  vehicles.save({ id, make: "Fiat" });
} catch (error) {
  if (isVehicleError(error)) reason = error.details.reason;
}
if (
  vehicles.findByPlate("34-ABC-123")?.id !== id ||
  vehicles.expiring({ on: "2026-11-12" })[0]?.daysLeft !== 19 ||
  reason !== "common.versionRequired"
)
  throw new Error("ESM: the entries do not work together");
const { objectId } = vehicles.get(id);
damage.save({ objectId, source: { type: "vehicle.profile", id } }, { id: null, partCode: "hood", kind: "dented" });
if (
  damage.list({ objectId }).length !== 1 ||
  !damageSketchImage("suv", damage.list({ objectId })).startsWith("data:image/svg+xml;base64,") ||
  DAMAGE_MARK_ENTITY !== "vehicle.damage_mark" ||
  typeof DamageEditor !== "function"
)
  throw new Error("ESM: the damage marks do not work");
console.log("@handijitcom/domain-vehicle, /sqlite, /react: ESM OK");
JS

cat > cjs.cjs <<'JS'
const { DatabaseSync } = require("node:sqlite");

const { migrateDataTables } = require("@handijitcom/data/sqlite");
const { migrateCustomFieldSchema } = require("@handijitcom/domain-custom-field/sqlite");
const { migrateAssetSchema } = require("@handijitcom/domain-asset/sqlite");
const { VehicleError, validateVehicleIdentity } = require("@handijitcom/domain-vehicle");
const { migrateVehicleSchema, VEHICLE_SCHEMA_VERSION } = require("@handijitcom/domain-vehicle/sqlite");
const { DamageSketch } = require("@handijitcom/domain-vehicle/react");

if (
  new VehicleError("x", "INVALID").name !== "VehicleError" ||
  validateVehicleIdentity({ plate: "06a1234" }).plate !== "06 A 1234"
)
  throw new Error("CJS: the pure entry is broken");
const db = new DatabaseSync(":memory:");
migrateDataTables(db);
migrateCustomFieldSchema(db);
migrateAssetSchema(db);
if (migrateVehicleSchema(db).to !== VEHICLE_SCHEMA_VERSION) throw new Error("CJS: the sqlite entry is broken");
if (typeof DamageSketch !== "function") throw new Error("CJS: the react entry is broken");
console.log("@handijitcom/domain-vehicle, /sqlite, /react: CJS OK");
JS

node esm.mjs
node cjs.cjs
