import type { DataContext } from "@handijitcom/data/sqlite";

import { makeInternals } from "./context";
import type { VehicleServiceOptions } from "./context";
import { createVehicles } from "./vehicles";
import type { VehiclesPart } from "./vehicles";

/** The vehicle module's service face (`createVehicleService`). */
type VehicleService = {
  readonly vehicles: VehiclesPart;
};

/**
 * The vehicle module's service face over one file's data context, after `migrateDataTables`,
 * `@handijitcom/domain-asset`'s migrations and `migrateVehicleSchema`. Every write goes through
 * `@handijitcom/data`'s record store (common columns, the optimistic lock, soft delete, the
 * journal) in the context's transaction; a card's object is written through the program's asset
 * registry in the same transaction. A refusal is a `VehicleError` (ORTAK §10).
 */
const createVehicleService = (
  context: DataContext,
  options: VehicleServiceOptions
): VehicleService =>
  Object.freeze({
    vehicles: Object.freeze(createVehicles(makeInternals(context, options))),
  });

export { createVehicleService };
export type { VehicleService, VehicleServiceOptions };
