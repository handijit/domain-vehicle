import { ServiceError } from "@handijitcom/data";
import { migrateModule } from "@handijitcom/data/sqlite";
import { describe, expect, test } from "vitest";

import * as pure from "../lib/index";
import * as react from "../lib/react";
import * as sqlite from "../lib/sqlite";
import { openDb, ref } from "./support/db";

// The public surface of every entry, name for name (NPM_PACKAGE.md section 12): a name missing
// or added here is a breaking change or a new feature, never an accident.

describe("entries", () => {
  test("the pure entry", () => {
    expect(Object.keys(pure).sort()).toEqual([
      "DAMAGE_KINDS",
      "DAMAGE_LIMITS",
      "DAMAGE_MARK_ENTITY",
      "DAMAGE_PARTS",
      "DAMAGE_SIZES",
      "DEFAULT_BODY",
      "DEFAULT_TYPE_CODE",
      "DEFAULT_WARN_DAYS",
      "EXPIRY_KINDS",
      "EXPIRY_STATUSES",
      "LIMITS",
      "MARKER_RADIUS",
      "MARK_KINDS",
      "PAINT_KINDS",
      "PLATE_KINDS",
      "SKETCH_VIEWS",
      "VEHICLE_BODIES",
      "VEHICLE_ENTITY",
      "VEHICLE_PARTS",
      "VEHICLE_REFUSAL_CODES",
      "VEHICLE_TEXTS",
      "VehicleError",
      "checkDamage",
      "damageRows",
      "damageSketchImage",
      "damageSketchSvg",
      "expiryOf",
      "formatPlate",
      "invalidFields",
      "isMoved",
      "isPaintKind",
      "isValidVin",
      "isVehicleError",
      "mergeVehicleTexts",
      "normalizeVin",
      "partName",
      "plateKey",
      "pointOn",
      "reviveVehicleError",
      "sketchLayout",
      "thicknessText",
      "validateVehicleIdentity",
      "vehicleError",
      "vehicleTypeSchema",
    ]);
    expect(pure.VEHICLE_ENTITY).toBe("vehicle.profile");
    expect(Object.isFrozen(pure.VEHICLE_REFUSAL_CODES)).toBe(true);
  });

  test("the sqlite entry", () => {
    expect(Object.keys(sqlite).sort()).toEqual([
      "VEHICLE_MODULE",
      "VEHICLE_SCHEMA_SQL",
      "VEHICLE_SCHEMA_STEPS",
      "VEHICLE_SCHEMA_VERSION",
      "VEHICLE_TABLES",
      "createVehicleService",
      "migrateVehicleSchema",
      "vehicleSchemaVersion",
    ]);
    expect(sqlite.VEHICLE_MODULE).toMatchObject({
      name: "vehicle",
      layer: "domain",
      after: ["asset"],
    });
    expect(sqlite.VEHICLE_MODULE.tables.map((table) => table.name)).toEqual([
      "vehicle_profile",
      "vehicle_damage_mark",
      "vehicle_schema",
    ]);
  });

  test("the react entry", () => {
    expect(Object.keys(react).sort()).toEqual([
      "DamageComparisonView",
      "DamageEditor",
      "DamageList",
      "DamageSketch",
      "VehicleTextsProvider",
      "draftsOf",
      "useVehicleTexts",
    ]);
  });
});

describe("schema", () => {
  test("two steps, idempotent, with its own savepoints or the host's transaction", () => {
    const fresh = openDb({ vehicle: false });
    expect(sqlite.vehicleSchemaVersion(fresh)).toBe(0);
    let used = 0;
    expect(
      sqlite.migrateVehicleSchema(fresh, {
        transaction: (work) => {
          used++;
          return work();
        },
      })
    ).toEqual({ from: 0, to: 2 });
    expect(used).toBe(1);
    const db = openDb();
    expect(sqlite.VEHICLE_SCHEMA_VERSION).toBe(2);
    expect(sqlite.vehicleSchemaVersion(db)).toBe(2);
    expect(sqlite.migrateVehicleSchema(db)).toEqual({ from: 2, to: 2 });
    const columns = (
      db.prepare("PRAGMA table_info(vehicle_profile)").all() as {
        name: string;
      }[]
    ).map((column) => column.name);
    expect(columns).toEqual([
      "id",
      "version",
      "created_at",
      "updated_at",
      "deleted_at",
      "object_id",
      "plate_kind",
      "make",
      "model",
      "model_year",
      "color",
      "inspection_due_on",
      "traffic_insurance_ends_on",
      "casco_ends_on",
      "object_changes",
      "search",
      "body_type",
    ]);
    expect(
      db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'vehicle_%' ORDER BY name"
        )
        .all()
    ).toEqual([
      { name: "vehicle_damage_mark" },
      { name: "vehicle_profile" },
      { name: "vehicle_schema" },
    ]);
  });

  test("a file of version 1 keeps its cards when the marks come", () => {
    const db = openDb({ vehicle: false });
    migrateModule(db, {
      name: "vehicle",
      steps: sqlite.VEHICLE_SCHEMA_STEPS.slice(0, 1),
    });
    db.exec("PRAGMA foreign_keys = OFF");
    db.exec(
      `INSERT INTO vehicle_profile (id, version, created_at, updated_at, object_id, make, search)
        VALUES ('${ref(1)}', 3, '2026-11-12T07:00:00.000Z', '2026-11-12T07:00:00.000Z', '${ref(2)}', 'Fiat', 'fiat')`
    );
    expect(sqlite.migrateVehicleSchema(db)).toEqual({ from: 1, to: 2 });
    expect(
      db.prepare("SELECT version, make, body_type FROM vehicle_profile").get()
    ).toEqual({ version: 3, make: "Fiat", body_type: null });
  });
});

describe("errors", () => {
  test("a VehicleError is data's ServiceError, known across copies and processes", () => {
    const error = pure.vehicleError(
      pure.VEHICLE_TEXTS,
      "vehicles.notFound",
      "id"
    );
    expect(error).toBeInstanceOf(ServiceError);
    expect(error).toMatchObject({
      name: "VehicleError",
      code: "NOT_FOUND",
      message: pure.VEHICLE_TEXTS.vehicles.notFound,
      fields: [{ field: "id", message: pure.VEHICLE_TEXTS.vehicles.notFound }],
      details: { reason: "vehicles.notFound" },
    });
    expect(pure.isVehicleError(error)).toBe(true);
    expect(pure.isVehicleError(new Error("x"))).toBe(false);
    const revived = pure.reviveVehicleError({
      name: "VehicleError",
      code: "INVALID",
      message: "m",
      fields: [{ field: "plate", message: "m" }],
      details: { reason: "invalid" },
    });
    expect(pure.isVehicleError(revived)).toBe(true);
    expect(revived).toMatchObject({
      code: "INVALID",
      details: { reason: "invalid" },
    });
    expect(pure.invalidFields([], "fallback")).toMatchObject({
      message: "fallback",
      code: "INVALID",
      details: { reason: "invalid" },
    });
    for (const [reason, code] of Object.entries(pure.VEHICLE_REFUSAL_CODES))
      if (reason !== "invalid")
        expect(
          pure.vehicleError(
            pure.VEHICLE_TEXTS,
            reason as Exclude<pure.VehicleRefusal, "invalid">
          ).code
        ).toBe(code);
  });

  test("texts take a program's words at any depth", () => {
    const texts = pure.mergeVehicleTexts({ vehicles: { typeName: "Taşıt" } });
    expect(texts.vehicles.typeName).toBe("Taşıt");
    expect(texts.vehicles.plateLabel).toBe("Plaka");
    expect(pure.vehicleTypeSchema({}, texts).name).toBe("Taşıt");
  });
});
