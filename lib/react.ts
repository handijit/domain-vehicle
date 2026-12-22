// The React entry: a vehicle's damages on the drawing of its body type and in words, built from
// @handijitcom/ui. It reaches the pure entry by its published name; the marks come through the
// props, and the page stores them with its own record.
export { DamageComparisonView } from "./react/damage-comparison";
export type { DamageComparisonViewProps } from "./react/damage-comparison";
export { DamageEditor, draftsOf } from "./react/damage-editor";
export type { DamageDraft, DamageEditorProps } from "./react/damage-editor";
export { DamageList } from "./react/damage-list";
export type { DamageListProps } from "./react/damage-list";
export { DamageSketch } from "./react/damage-sketch";
export type { DamageSketchProps } from "./react/damage-sketch";
export { useVehicleTexts, VehicleTextsProvider } from "./react/texts-context";
export type { VehicleTextsProviderProps } from "./react/texts-context";
