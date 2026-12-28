# @handijitcom/domain-vehicle

[![npm](https://img.shields.io/npm/v/@handijitcom/domain-vehicle.svg)](https://www.npmjs.com/package/@handijitcom/domain-vehicle)
[![CI](https://github.com/handijit/domain-vehicle/actions/workflows/ci.yml/badge.svg)](https://github.com/handijit/domain-vehicle/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@handijitcom/domain-vehicle.svg)](./LICENSE)

The vehicle card of Han Dijit desktop programs (the service engine's `vehicle` module): a
`vehicle_profile` one to one with its `@handijitcom/domain-asset` object. The plate is the
object's code and the chassis number its second identity; the card keeps the plate kind, make,
model, model year, colour, body type and the inspection, traffic insurance and casco end days, and
lists the end days that are past or coming. A vehicle's **damage and paint marks** are kept beside
it, drawn on a sketch of its body type, compared between two handovers, and printed.

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Damage marks](#damage-marks)
- [Tables](#tables)
- [API reference](#api-reference)
- [Semantics](#semantics)
- [Errors](#errors)
- [Migrating from @handijit/domain-vehicle](#migrating-from-handijitdomain-vehicle)
- [License](#license)

## Requirements

Node 24 or later (`node:sqlite`), and the peers `@handijitcom/app-kit` 1 to 7, `data` 2.1, `date` 1,
`domain-asset` 1 (with its own peers) and `tr` 1.1. The `/react` entry also needs React 19 and
`@handijitcom/ui` 4; import `@handijitcom/domain-vehicle/styles.css` once, after ui's and
app-kit's.

## Installation

```sh
npm install @handijitcom/domain-vehicle @handijitcom/domain-asset @handijitcom/data \
  @handijitcom/app-kit @handijitcom/date @handijitcom/tr
```

## Quick start

```ts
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
import {
  createVehicleService,
  migrateVehicleSchema,
} from "@handijitcom/domain-vehicle/sqlite";

const db = new DatabaseSync(":memory:");
migrateDataTables(db);
migrateCustomFieldSchema(db);
registerCustomFieldFunctions(db);
migrateAssetSchema(db);
migrateVehicleSchema(db);
const data = createDataContext(db);
const asset = createAssetService(data);
const { vehicles } = createVehicleService(data, { asset });

const type = vehicles.defineType(); // the asset type "vehicle": plate, chassis number, km
const id = vehicles.save({
  id: null,
  typeId: type.id,
  plate: "34 abc 123",
  vin: "WVWZZZ1JZ3W386752",
  make: "Volkswagen",
  inspectionDueOn: "2026-12-01",
});
vehicles.findByPlate("34-ABC-123")?.plate; // "34 ABC 123"
vehicles.save({ id, version: 1, color: "Beyaz" }); // a change needs the version read
vehicles.expiring({ on: "2026-11-12" }); // [{ kind: "inspection", daysLeft: 19, ... }]
```

## Damage marks

A mark is one damage at a spot of a part, or the paint state of a whole panel. It belongs to the
vehicle and names the record it was **found at** (`source`), so nothing is copied from one handover
to the next: a return's new damages are the marks found since the delivery.

```ts
const { damage } = createVehicleService(data, {
  asset,
  // The slip is printed or signed: its marks no longer change.
  isDamageFinal: (source) => handovers.isPrinted(source.id),
});

const out = { source: { type: "trip.handover", id: outId }, at: outAt };
const back = { source: { type: "trip.handover", id: inId }, at: inAt };

// The wizard's step, in the engine's own transaction; answers the marks' ids in order.
damage.record({
  objectId,
  source: back.source,
  foundAt: back.at,
  marks: [
    {
      id: null,
      partCode: "left_front_door",
      kind: "scratched",
      size: "medium",
    },
  ],
  removed: [], // this record's own marks taken off again: { id, version }
});
damage.compare(objectId, out, back); // { kept, added, closed }
damage.list({ objectId, asOf: out }); // what the vehicle had at the delivery
damage.repair(markId, version, "Boyacıda düzeltildi"); // closed from now on
```

On the page:

```tsx
<DamageEditor
  body={vehicle.bodyType}
  known={earlier} // damages of earlier records, not changed here
  value={drafts} // this record's own: draftsOf(marks), or []
  onChange={setDrafts}
  renderPhotos={(key) => <PhotoDropZone … />}
/>
<DamageComparisonView body={vehicle.bodyType} comparison={comparison} />
```

On paper (black, white and one grey), for a `@handijitcom/doc-template` template's data:

```ts
const marks = [...kept, ...added.map((mark) => ({ ...mark, isNew: true }))];
const data = {
  sketch: damageSketchImage(vehicle.bodyType, marks), // an <img> value, 860 × 410
  damages: damageRows(vehicle.bodyType, marks), // sign, part, kind, size, note, state
};
```

- **Photos** belong to the mark in `@handijitcom/domain-attachment`: the owner is
  `{ type: DAMAGE_MARK_ENTITY, id: markId }`. Before the mark is stored its photos are kept by the
  draft's `key`; `record` answers the ids in the drafts' order. A form that was closed without
  saving leaves its key out of `value`: drop its photos.
- **Two damages on one spot** are two marks; the second number stands beside the first, with a line
  to the spot.
- **A mark of an earlier record** is neither changed nor removed from a later one
  (`damage.otherSource`): a damage that is gone was repaired, one that grew is a new mark.
- **A final record's marks** (`isDamageFinal`) stay as they are; `repair` still closes them, and
  `list({ asOf })` of that record still answers them. The printed document itself is frozen by
  doc-template's `frozen`.
- **Paint states** (`original`, `local_painted`, `painted`, `replaced`) are for the thirteen body
  panels (`VEHICLE_PARTS`), one a panel: a later one closes the earlier one, and gives it back when
  it is removed. `DamageEditor withPaint` offers them.
- **A spot** is kept in thousandths of its part, so correcting the vehicle's body type keeps the
  mark on its part.
- **Without the drawing:** the drawing answers the pointer and touch; the "Hasar ekle" button and
  the list of parts do the same for the keyboard and screen readers, and alone reach the interior
  and the underbody.

## Tables

| Table                 | Class  | Columns                                                                                                                                                                                                                                             |
| --------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vehicle_profile`     | main   | common columns, `object_id` → `asset_object`, `plate_kind` (`tr`, `other`), `make`, `model`, `model_year`, `color`, `inspection_due_on`, `traffic_insurance_ends_on`, `casco_ends_on`, `object_changes`, `body_type`, `search`                      |
| `vehicle_damage_mark` | main   | common columns, `object_id` → `asset_object`, `source_type` + `source_id`, `part_code`, `kind`, `size`, `thickness_um`, `point_view`, `point_x`, `point_y`, `note`, `found_at`, `closed_at`, `close_note`, `replaced_by_id` → `vehicle_damage_mark` |
| `vehicle_schema`      | helper | the module's schema version                                                                                                                                                                                                                         |

One live card per object. The plate and chassis number live on the object (`code`, `code_key`,
`second_code`, `second_code_key`); the card does not repeat them. Other packages refer to a card
as `vehicle.profile` (`VEHICLE_ENTITY`).

## API reference

### Pure (`@handijitcom/domain-vehicle`)

- `validateVehicleIdentity(input, texts?)`: the service engine's `vehicle.validate`; a civil plate
  by `@handijitcom/tr`'s `isLicensePlate`, an `other` plate by its characters (at most 15), a
  chassis number of 17 characters without I, O and Q ("yok", "bilinmiyor" or "-" is none). Answers the values or the field issues.
- `plateKey`, `formatPlate`, `normalizeVin`, `isValidVin`, `expiryOf(endsOn, today, warnDays)`.
- `vehicleTypeSchema(overrides?, texts?)`, `VEHICLE_TEXTS`, `mergeVehicleTexts`.
- `VehicleError`, `isVehicleError`, `reviveVehicleError`, `vehicleError`, `invalidFields`,
  `VEHICLE_REFUSAL_CODES`; constants `PLATE_KINDS`, `EXPIRY_KINDS`, `EXPIRY_STATUSES`, `LIMITS`,
  `DEFAULT_WARN_DAYS`, `DEFAULT_TYPE_CODE`, `VEHICLE_ENTITY`.

- `VEHICLE_BODIES`, `DEFAULT_BODY`, `DAMAGE_PARTS`, `VEHICLE_PARTS`, `DAMAGE_KINDS`, `PAINT_KINDS`,
  `MARK_KINDS`, `DAMAGE_SIZES`, `SKETCH_VIEWS`, `DAMAGE_LIMITS`, `DAMAGE_MARK_ENTITY`,
  `MARKER_RADIUS`; `checkDamage(input, texts?)`, `isPaintKind(kind)`.
- `sketchLayout(body, marks)`, `pointOn(body, view, part, x, y)`, `isMoved(marker)`: the drawing
  with its numbered marks, for a screen of your own.
- `damageSketchSvg(body, marks, texts?)`, `damageSketchImage(body, marks, texts?)`,
  `damageRows(body, marks, texts?)`, `partName(part, body?, texts?)`, `thicknessText(um, texts?)`.

### React (`@handijitcom/domain-vehicle/react`)

- `DamageEditor`, `draftsOf(marks)`, `DamageComparisonView`, `DamageSketch`, `DamageList`.
- `VehicleTextsProvider`, `useVehicleTexts`.

### SQLite (`@handijitcom/domain-vehicle/sqlite`)

- `migrateVehicleSchema(db, { transaction? })`, `vehicleSchemaVersion(db)`, `VEHICLE_SCHEMA_SQL`,
  `VEHICLE_SCHEMA_STEPS`, `VEHICLE_SCHEMA_VERSION`, `VEHICLE_MODULE`, `VEHICLE_TABLES`.
- `createVehicleService(data, { asset, texts?, timeZone?, warnDays?, isDamageFinal? })`
  `.damage`: `save`, `record`, `remove`, `repair`, `reopen`, `get`, `list`, `compare`; `.vehicles`:
  `defineType(code?, overrides?)`, `validate`, `save`, `get`, `byObject`, `findByPlate`, `list`,
  `expiring`, `remove`.

## Semantics

- **Plate key** (ORTAK §6): spaces and hyphens removed, upper case; every form of i (i, ı, İ) is
  the Latin I. A civil plate is shown in its three parts ("34 ABC 123").
- **Save:** a field left out keeps its stored value, `null` clears it. The object is written
  through the asset registry in the same transaction (plate, chassis number, name, branch,
  `custom` values); the card's `version` moves when only the object changed, too.
- **Optimistic lock:** a change needs the card's `version` (ORTAK §3); a stale one is data's
  `VERSION_CONFLICT`.
- **Expiring list:** every past end day and those within `withinDays` (default the service's
  `warnDays`, 30), soonest first, then by plate and kind; scoped by `branchIds`.
- **Remove:** soft-deletes the card and its object; an engine's veto keeps both.

## Errors

A refusal is a `VehicleError` (data's `ServiceError`) with an ORTAK §10 code and
`details.reason`: `invalid` and `common.versionRequired` (`INVALID`), `vehicles.notFound`,
`vehicles.objectNotFound`, `damage.notFound` and `damage.objectNotFound` (`NOT_FOUND`),
`damage.otherSource` and `damage.sourceFinal` (`BLOCKED`), `damage.alreadyClosed` and
`damage.notRepaired` (`WRONG_STATUS`). The asset registry's refusals come through with its code
and reason, and with the fields named `plate` and `vin` instead of `code` and `secondCode`.

## Migrating from @handijit/domain-vehicle

See the [changelog](./CHANGELOG.md): the thickness gauge import is
gone and the damage diagram is a new one; a change needs its `version`; the default type code is `vehicle`.

## License

MIT
