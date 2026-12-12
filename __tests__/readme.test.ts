import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import {
  migrateCustomFieldSchema,
  registerCustomFieldFunctions,
} from "@handijitcom/domain-custom-field/sqlite";
import {
  createAssetService,
  migrateAssetSchema,
} from "@handijitcom/domain-asset/sqlite";
import { expect, test } from "vitest";

import { createVehicleService, migrateVehicleSchema } from "../lib/sqlite";

// The README's quick start, as written there.
test("quick start", () => {
  const db = new DatabaseSync(":memory:");
  migrateDataTables(db);
  migrateCustomFieldSchema(db);
  registerCustomFieldFunctions(db);
  migrateAssetSchema(db);
  migrateVehicleSchema(db);
  const data = createDataContext(db, {
    now: () => Date.parse("2026-11-12T07:00:00.000Z"),
  });
  const asset = createAssetService(data);
  const { vehicles } = createVehicleService(data, { asset });

  const type = vehicles.defineType();
  expect(type.code).toBe("vehicle");
  const id = vehicles.save({
    id: null,
    typeId: type.id,
    plate: "34 abc 123",
    vin: "WVWZZZ1JZ3W386752",
    make: "Volkswagen",
    inspectionDueOn: "2026-12-01",
  });
  expect(vehicles.findByPlate("34-ABC-123")?.plate).toBe("34 ABC 123");
  vehicles.save({ id, version: 1, color: "Beyaz" });
  expect(vehicles.expiring({ on: "2026-11-12" })).toMatchObject([
    { kind: "inspection", daysLeft: 19 },
  ]);
});
