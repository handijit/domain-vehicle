// The data process's entry: the module's tables and their migration on `@handijitcom/data`, and the
// service of the vehicle cards and damage marks over the host's data context and the program's asset registry. It runs
// where the database is (Electron's utility process, or Node in a test).
export type { DamagePart } from "./sqlite/damage";
export type { VehicleServiceOptions } from "./sqlite/context";
export {
  migrateVehicleSchema,
  VEHICLE_MODULE,
  VEHICLE_SCHEMA_SQL,
  VEHICLE_SCHEMA_STEPS,
  VEHICLE_SCHEMA_VERSION,
  vehicleSchemaVersion,
} from "./sqlite/schema";
export type { MigrateVehicleOptions } from "./sqlite/schema";
export { createVehicleService } from "./sqlite/service";
export type { VehicleService } from "./sqlite/service";
export { VEHICLE_TABLES } from "./sqlite/tables";
export type { VehiclesPart } from "./sqlite/vehicles";
