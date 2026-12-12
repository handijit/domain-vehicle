import type { TypeSchema } from "@handijitcom/domain-asset";

import { VEHICLE_TEXTS } from "./texts";
import type { VehicleTexts } from "./texts";

/**
 * The asset type a vehicle card stands on (`vehicles.defineType`): the plate as its code and the
 * chassis number as its optional, unique second identity, both kept without spaces, and a `km`
 * meter (the odometer) flagged above 1.500 km a day. `overrides` adds the sector's custom fields.
 */
const vehicleTypeSchema = (
  overrides: Partial<TypeSchema> = {},
  texts: VehicleTexts = VEHICLE_TEXTS
): TypeSchema => ({
  name: texts.vehicles.typeName,
  identity: {
    code: { label: texts.vehicles.plateLabel, compact: true },
    second: { label: texts.vehicles.vinLabel, compact: true, unique: true },
  },
  meterUnit: "km",
  maxDailyIncrease: 1500,
  ...overrides,
});

export { vehicleTypeSchema };
