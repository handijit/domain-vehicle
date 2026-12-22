import { DatabaseSync } from "node:sqlite";

import { createDataContext, migrateDataTables } from "@handijitcom/data/sqlite";
import type { DataContext } from "@handijitcom/data/sqlite";
import {
  migrateCustomFieldSchema,
  registerCustomFieldFunctions,
} from "@handijitcom/domain-custom-field/sqlite";
import {
  createAssetService,
  migrateAssetSchema,
} from "@handijitcom/domain-asset/sqlite";
import type { AssetServiceOptions } from "@handijitcom/domain-asset/sqlite";

import type { VehicleServiceOptions } from "../../lib/sqlite";
import { createVehicleService, migrateVehicleSchema } from "../../lib/sqlite";

/** Thursday 12 November 2026, 10:00 in Istanbul. */
const NOW = Date.parse("2026-11-12T07:00:00.000Z");

/** A well-formed id no record has (UUIDv7 text, numbered). */
const ref = (n: number): string =>
  `0193a3c4-7e21-7a3b-9c4d-${String(n).padStart(12, "0")}`;

/** A fresh in-memory database with data's, the asset registry's and (unless told) this module's tables. */
const openDb = ({
  vehicle = true,
}: { vehicle?: boolean } = {}): DatabaseSync => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  migrateDataTables(db);
  migrateCustomFieldSchema(db);
  registerCustomFieldFunctions(db);
  migrateAssetSchema(db);
  if (vehicle) migrateVehicleSchema(db);
  return db;
};

/**
 * The vehicle service over a fresh database, with its asset registry and the vehicle type
 * installed, and a clock at `NOW` that moves 1 ms a read.
 */
const openVehicles = (
  options: Partial<Omit<VehicleServiceOptions, "asset">> = {},
  { assetOptions = {} }: { assetOptions?: AssetServiceOptions } = {}
) => {
  const db = openDb();
  let now = NOW;
  const data: DataContext = createDataContext(db, {
    now: () => (now += 1),
    actor: () => "u1",
  });
  const asset = createAssetService(data, assetOptions);
  const service = createVehicleService(data, { asset, ...options });
  const type = service.vehicles.defineType();
  return { db, data, asset, service, type };
};

/** The refusal a call throws: its code, its `details.reason`, its fields and sentence. */
const refusal = (
  call: () => unknown
): {
  name: string;
  code: string;
  reason: unknown;
  objectId?: unknown;
  fields: { field: string; message: string }[];
  message: string;
} => {
  try {
    call();
  } catch (error) {
    const e = error as {
      name: string;
      code: string;
      details?: { reason?: unknown; objectId?: unknown };
      fields?: readonly { field: string; message: string }[];
      message: string;
    };
    return {
      name: e.name,
      code: e.code,
      reason: e.details?.reason,
      ...(e.details?.objectId === undefined
        ? {}
        : { objectId: e.details.objectId }),
      fields: [...(e.fields ?? [])],
      message: e.message,
    };
  }
  throw new Error("expected a refusal");
};

export { NOW, openDb, openVehicles, ref, refusal };
