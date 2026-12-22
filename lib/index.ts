// The pure entry: the module's ids, model and inputs, its closed lists and limits, its refusal,
// its sentences and the rules every process shares (the plate and chassis number checks, the
// expiry status, the vehicle asset type). It loads in Electron's main process, the data process
// and a renderer.
export {
  DEFAULT_TYPE_CODE,
  DEFAULT_WARN_DAYS,
  EXPIRY_KINDS,
  EXPIRY_STATUSES,
  LIMITS,
  PLATE_KINDS,
  VEHICLE_ENTITY,
} from "./shared/constants";
export { checkDamage } from "./shared/damage/check";
export type { DamageCheck } from "./shared/damage/check";
export {
  DAMAGE_KINDS,
  DAMAGE_LIMITS,
  DAMAGE_MARK_ENTITY,
  DAMAGE_PARTS,
  DAMAGE_SIZES,
  DEFAULT_BODY,
  MARK_KINDS,
  PAINT_KINDS,
  SKETCH_VIEWS,
  VEHICLE_BODIES,
  VEHICLE_PARTS,
} from "./shared/damage/constants";
export type {
  ShapeTone,
  SketchShape,
  SketchViewDrawing,
} from "./shared/damage/drawing";
export {
  isMoved,
  isPaintKind,
  MARKER_RADIUS,
  pointOn,
  sketchLayout,
} from "./shared/damage/layout";
export type {
  SketchLayout,
  SketchMarker,
  SketchPaint,
  SketchViewLayout,
} from "./shared/damage/layout";
export { damageSketchImage, damageSketchSvg } from "./shared/damage/svg";
export { damageRows, partName, thicknessText } from "./shared/damage/words";
export type { DamageRow } from "./shared/damage/words";
export {
  invalidFields,
  isVehicleError,
  reviveVehicleError,
  VEHICLE_REFUSAL_CODES,
  VehicleError,
  vehicleError,
} from "./shared/errors";
export type { VehicleErrorCode, VehicleRefusal } from "./shared/errors";
export { expiryOf } from "./shared/expiry";
export type { ExpiryState } from "./shared/expiry";
export {
  formatPlate,
  isValidVin,
  normalizeVin,
  plateKey,
  validateVehicleIdentity,
} from "./shared/identity";
export type { VehicleIdentity, VehicleIdentityInput } from "./shared/identity";
export { mergeVehicleTexts, VEHICLE_TEXTS } from "./shared/texts";
export type { VehicleTextOverrides, VehicleTexts } from "./shared/texts";
export { vehicleTypeSchema } from "./shared/type-schema";
export type {
  DamageComparison,
  DamageItem,
  DamageListInput,
  DamageMark,
  DamageMarkId,
  DamageMarkInput,
  DamageMoment,
  DamagePartCode,
  DamagePoint,
  DamageRecordInput,
  DamageSize,
  DamageTarget,
  MarkKind,
  Ref,
  SketchMark,
  SketchView,
  VehicleBody,
} from "./types/damage";
export type { ProfileId } from "./types/ids";
export type {
  ExpiringInput,
  VehicleInput,
  VehicleListInput,
} from "./types/inputs";
export type {
  ExpiringRow,
  Expiry,
  ExpiryKind,
  ExpiryStatus,
  PlateKind,
  Vehicle,
  VehicleListRow,
  VehiclePage,
  VehicleProfile,
} from "./types/model";
