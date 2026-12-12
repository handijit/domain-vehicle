import { defineTable, schemaTable } from "@handijitcom/data";

const PREFIX = "vehicle_";

// The module's table as `@handijitcom/data`'s table registry knows it (ORTAK §2): its class, its
// columns with their types and the fields folded into `search`. The store, the sync and the
// export archive read this declaration; `VEHICLE_SCHEMA_SQL` makes the same table.

const profile = defineTable({
  name: "vehicle_profile",
  prefix: PREFIX,
  class: "main",
  columns: {
    object_id: {
      type: "id",
      references: "asset_object",
      specName: "nesne_id",
    },
    plate_kind: { type: "text", specName: "plaka_turu" },
    make: { type: "text", specName: "marka" },
    model: { type: "text", specName: "model" },
    model_year: { type: "integer", nullable: true, specName: "model_yili" },
    color: { type: "text", specName: "renk" },
    inspection_due_on: {
      type: "date",
      nullable: true,
      specName: "muayene_bitis",
    },
    traffic_insurance_ends_on: {
      type: "date",
      nullable: true,
      specName: "sigorta_bitis",
    },
    casco_ends_on: { type: "date", nullable: true, specName: "kasko_bitis" },
    object_changes: { type: "integer" },
  },
  search: ["make", "model", "color"],
  description:
    "A vehicle card, one to one with its asset object (the plate and chassis number are the object's identity): plate kind, make, model, model year, colour, and the inspection, traffic insurance and casco end days.",
});

/** The module's table, with its schema version table. */
const VEHICLE_TABLES = Object.freeze({
  profile,
  schema: schemaTable(PREFIX),
});

export { VEHICLE_TABLES };
