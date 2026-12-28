# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.5.0] - 2026-12-28

### Changed

- "yok", "bilinmiyor", "-" and the like written as a chassis number are saved as none.
- An inspection, traffic insurance or casco end day newly written must be in the years 2000 to 15 years from now (a year
  typed as 0202 is refused, `common.dateYear`). A day already on a card never blocks a save.

## [1.4.2] - 2026-12-22

### Changed

- `@handijitcom/app-kit` 8 is accepted beside 7: nothing this package uses changed in it.

## [1.4.1] - 2026-12-22

### Fixed

- No button of the package sends the form it stands in by itself: each says its type, and lint
  (`handijit/button-has-type`, `@handijitcom/config` 1.6) refuses one that does not.

## [1.4.0] - 2026-12-22

### Changed

- A plate or a chassis number another vehicle has is refused as `CONFLICT` (`vehicles.plateTaken`,
  `vehicles.vinTaken`) with a sentence that names the plate, and `details.objectId` names the object that
  has it. It was the asset registry's `INVALID`.

## [1.3.0] - 2026-12-22

### Added

- **Damage and paint marks** (`createVehicleService(...).damage`): `save`, `record` (a wizard step
  at once), `remove`, `repair`, `reopen`, `get`, `list` (open, whole history, or as of a handover)
  and `compare` (a delivery against its return: kept, added, closed). A mark names the record it
  was found at; one of an earlier or a final record (`isDamageFinal`) is not changed or removed.
- **The drawing**: five body types (sedan, hatchback, SUV, van, pickup) in five views, the package's
  own. `sketchLayout`, `pointOn`; for paper `damageSketchSvg`, `damageSketchImage` and `damageRows`,
  in black, white and one grey.
- **`/react`** and `styles.css`: `DamageEditor` (press on the drawing, or the button and the list of
  parts), `DamageComparisonView`, `DamageSketch`, `DamageList`, `VehicleTextsProvider`. Optional
  peers `react` 19 and `@handijitcom/ui` 4.
- `VehicleInput.bodyType` and `VehicleProfile.bodyType`: null when not known.
- Schema step 2: `vehicle_damage_mark` and `vehicle_profile.body_type`. Existing cards do not change.

## [1.2.4] - 2026-12-19

### Changed

- Works with `@handijitcom/app-kit` 7 (peer `|| ^7.0.0`): the license-key model (D43) changes only
  a program's start, frame and settings, nothing this package uses.

## [1.2.3] - 2026-12-18

### Changed

- Works with `@handijitcom/app-kit` 6 (peer `|| ^6.0.0`): Back is now the shell's (owner, 18 Dec 2026, S1).

## [1.2.2] - 2026-12-16

### Changed

- Accepts `@handijitcom/app-kit` 5 (peer `^1.0.0 || ^2.0.0 || ^3.0.0 || ^4.0.0 || ^5.0.0`): 5 changes only the program frame
  (D41: Eklentiler in the menu, the sign-in gate), nothing this package uses.

## [1.2.1] - 2026-12-15

### Changed

- Accepts `@handijitcom/app-kit` 4 (peer `^1.0.0 || ^2.0.0 || ^3.0.0 || ^4.0.0`): 4.0 removed only the feature
  switches and the menu limit, which this package never used.

## [1.2.0] - 2026-12-15

### Changed

- Accepts `@handijitcom/app-kit` 3 (peer `^1.0.0 || ^2.0.0 || ^3.0.0`); tests run
  against it. The smoke test installs the peers at the lockfile's versions
  (`@handijitcom/config`'s `handijit-smoke-install`).

## [1.1.0] - 2026-12-15

### Changed

- Accepts the new majors; tests and the smoke test run against ui 4 and app-kit 2. Peers:
  `@handijitcom/app-kit` `^1.0.0 || ^2.0.0`.

## [1.0.0] - 2026-12-12

First release under the `@handijitcom` scope: previously `@handijit/domain-vehicle` 0.1.1,
unpublished and used by no program, rebuilt against the service engine's `vehicle` module. An
archive build (with its archive peers) and this one were run side by side on 36,000 random calls
of the pure functions and 40 random worlds on SQLite (1,509 steps); they differ only in the
deliberate changes below.

### Changed

- **Renamed** to `@handijitcom/domain-vehicle` on `@handijitcom/data` 2.1, `app-kit` 1,
  `domain-asset` 1, `date` 1 (the day arithmetic) and `tr` 1.1 (`isLicensePlate`).
- An update needs the card's `version` (ORTAK §3); without it the save is refused (`INVALID` on
  `version`, `common.versionRequired`). The card's version also moves when a save changes only
  its object (`object_changes`), so a stale form cannot overwrite a plate or name.
- Refusals carry `details.reason` (`VEHICLE_REFUSAL_CODES`, `vehicleError`); an engine's veto of
  a removal is the asset registry's `BLOCKED` (was `CONFLICT`).
- `VEHICLE_SCHEMA_V1_SQL` is `VEHICLE_SCHEMA_SQL` (one step); `VEHICLE_MODULE` added.
- `DEFAULT_TYPE_CODE` is `vehicle` (was `arac`).
- `save` takes the object's `custom` values.

### Removed (service engine document, Ek A: "Hasar/boya şeması")

- The `vehicle_damage_mark` table, the `damage` and `thickness` service parts, the diagram
  (`VEHICLE_PARTS`, `diagramView`, `renderDiagramSvg`, statuses and colours), the thickness gauge
  CSV import (`readThicknessDump`) and the `/react` entry (`VehicleDamageDiagram`).

### Fixed

- A letter whose capital is two letters (ß, ﬀ) became them: "34 Aß 123" passed as a civil plate
  and a 16 character text ending in ß as a chassis number.
- "34 ABİ 12" (Caps Lock on a Turkish keyboard) was refused while "34 abi 12" was taken.
