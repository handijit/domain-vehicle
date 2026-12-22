import { createTextsContext } from "@handijitcom/app-kit/react";
import type { TextsProviderProps } from "@handijitcom/app-kit/react";
import { VEHICLE_TEXTS } from "@handijitcom/domain-vehicle";
import type { VehicleTexts } from "@handijitcom/domain-vehicle";

// The one text pattern of every package (app-kit's `createTextsContext`).
const { TextsProvider, useTexts } = createTextsContext(VEHICLE_TEXTS, {
  name: "VehicleTexts",
});

/** Props of `VehicleTextsProvider`: the words to replace (`texts`) and what is below it. */
type VehicleTextsProviderProps = TextsProviderProps<VehicleTexts>;

/** Gives every component below it the program's words, over those of a provider above. */
const VehicleTextsProvider = TextsProvider;

/** The words of the nearest `VehicleTextsProvider`, or the defaults. */
const useVehicleTexts = (): VehicleTexts => useTexts();

export { useVehicleTexts, VehicleTextsProvider };
export type { VehicleTextsProviderProps };
