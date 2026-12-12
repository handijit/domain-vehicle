# @handijitcom/domain-vehicle

[![npm](https://img.shields.io/npm/v/@handijitcom/domain-vehicle.svg)](https://www.npmjs.com/package/@handijitcom/domain-vehicle)
[![CI](https://github.com/handijit/domain-vehicle/actions/workflows/ci.yml/badge.svg)](https://github.com/handijit/domain-vehicle/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@handijitcom/domain-vehicle.svg)](./LICENSE)

The vehicle card of Han Dijit desktop programs (the service engine's `vehicle` module): a
`vehicle_profile` one to one with its `@handijitcom/domain-asset` object. The plate is the
object's code and the chassis number its second identity; the card keeps the plate kind, make,
model, model year, colour and the inspection, traffic insurance and casco end days, and lists the
end days that are past or coming.

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Tables](#tables)
- [API reference](#api-reference)
- [Semantics](#semantics)
- [Errors](#errors)
- [Migrating from @handijit/domain-vehicle](#migrating-from-handijitdomain-vehicle)
- [License](#license)

## Requirements

Node 24 or later (`node:sqlite`), and the peers `@handijitcom/app-kit` 1, `data` 2.1, `date` 1,
`domain-asset` 1 (with its own peers) and `tr` 1.1.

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

## Tables

| Table             | Class  | Columns                                                                                                                                                                                                           |
| ----------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vehicle_profile` | main   | common columns, `object_id` → `asset_object`, `plate_kind` (`tr`, `other`), `make`, `model`, `model_year`, `color`, `inspection_due_on`, `traffic_insurance_ends_on`, `casco_ends_on`, `object_changes`, `search` |
| `vehicle_schema`  | helper | the module's schema version                                                                                                                                                                                       |

One live card per object. The plate and chassis number live on the object (`code`, `code_key`,
`second_code`, `second_code_key`); the card does not repeat them. Other packages refer to a card
as `vehicle.profile` (`VEHICLE_ENTITY`).

## API reference

### Pure (`@handijitcom/domain-vehicle`)

- `validateVehicleIdentity(input, texts?)`: the service engine's `vehicle.validate`; a civil plate
  by `@handijitcom/tr`'s `isLicensePlate`, an `other` plate by its characters (at most 15), a
  chassis number of 17 characters without I, O and Q. Answers the values or the field issues.
- `plateKey`, `formatPlate`, `normalizeVin`, `isValidVin`, `expiryOf(endsOn, today, warnDays)`.
- `vehicleTypeSchema(overrides?, texts?)`, `VEHICLE_TEXTS`, `mergeVehicleTexts`.
- `VehicleError`, `isVehicleError`, `reviveVehicleError`, `vehicleError`, `invalidFields`,
  `VEHICLE_REFUSAL_CODES`; constants `PLATE_KINDS`, `EXPIRY_KINDS`, `EXPIRY_STATUSES`, `LIMITS`,
  `DEFAULT_WARN_DAYS`, `DEFAULT_TYPE_CODE`, `VEHICLE_ENTITY`.

### SQLite (`@handijitcom/domain-vehicle/sqlite`)

- `migrateVehicleSchema(db, { transaction? })`, `vehicleSchemaVersion(db)`, `VEHICLE_SCHEMA_SQL`,
  `VEHICLE_SCHEMA_STEPS`, `VEHICLE_SCHEMA_VERSION`, `VEHICLE_MODULE`, `VEHICLE_TABLES`.
- `createVehicleService(data, { asset, texts?, timeZone?, warnDays? }).vehicles`:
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
`details.reason`: `invalid` and `common.versionRequired` (`INVALID`), `vehicles.notFound` and
`vehicles.objectNotFound` (`NOT_FOUND`). The asset registry's refusals come through with its code
and reason, and with the fields named `plate` and `vin` instead of `code` and `secondCode`.

## Migrating from @handijit/domain-vehicle

See the [changelog](./CHANGELOG.md): the damage and paint diagram, the thickness gauge import and
the React entry are gone; a change needs its `version`; the default type code is `vehicle`.

## License

MIT
