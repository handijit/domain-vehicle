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
