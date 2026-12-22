import { defineTable, schemaTable } from "@handijitcom/data";

const PREFIX = "vehicle_";

// The module's tables as `@handijitcom/data`'s table registry knows it (ORTAK §2): its class, its
// columns with their types and the fields folded into `search`. The store, the sync and the
// export archive read this declaration; `VEHICLE_SCHEMA_STEPS` make the same tables.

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
    body_type: { type: "text", nullable: true },
  },
  search: ["make", "model", "color"],
  description:
    "A vehicle card, one to one with its asset object (the plate and chassis number are the object's identity): plate kind, make, model, model year, colour, body type, and the inspection, traffic insurance and casco end days.",
});

const damageMark = defineTable({
  name: "vehicle_damage_mark",
  prefix: PREFIX,
  class: "main",
  columns: {
    object_id: { type: "id", references: "asset_object" },
    source_type: { type: "text" },
    source_id: { type: "id" },
    part_code: { type: "text" },
    kind: { type: "text" },
    size: { type: "text", nullable: true },
    thickness_um: { type: "integer", nullable: true },
    point_view: { type: "text", nullable: true },
    point_x: { type: "integer", nullable: true },
    point_y: { type: "integer", nullable: true },
    note: { type: "text" },
    found_at: { type: "instant" },
    closed_at: { type: "instant", nullable: true },
    close_note: { type: "text" },
    replaced_by_id: {
      type: "id",
      nullable: true,
      references: "vehicle_damage_mark",
    },
  },
  description:
    "A damage or a panel's paint state on a vehicle: the part and the spot on it, the kind, size or thickness, the record it was found at and when, and when it was repaired or a later paint state took its place.",
});

/** The module's tables, with its schema version table. */
const VEHICLE_TABLES = Object.freeze({
  profile,
  damageMark,
  schema: schemaTable(PREFIX),
});

export { VEHICLE_TABLES };
