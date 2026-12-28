// The closed lists and limits of the module: what its CHECK constraints allow and its service
// checks, in one place.

/**
 * How a plate is checked: a Turkish civil plate (`tr`, "34 ABC 123", the shape
 * `@handijitcom/tr`'s `isLicensePlate` checks), or any other plate (`other`: a foreign,
 * diplomatic or official plate, kept as typed in upper case).
 */
const PLATE_KINDS = ["tr", "other"] as const;

/**
 * The end days a vehicle card keeps: the periodic inspection (muayene), the compulsory traffic
 * insurance (zorunlu trafik sigortası) and the casco insurance (kasko).
 */
const EXPIRY_KINDS = ["inspection", "traffic_insurance", "casco"] as const;

/**
 * Where an end day stands on a day: past (`expired`), within the warning days (`upcoming`), or
 * later (`valid`).
 */
const EXPIRY_STATUSES = ["expired", "upcoming", "valid"] as const;

/** The entity a vehicle is referred to by from other packages (ORTAK §2). */
const VEHICLE_ENTITY = "vehicle.profile";

/** The days before an end day a vehicle shows on the expiring list, unless told otherwise. */
const DEFAULT_WARN_DAYS = 30;

/** The asset type code `vehicles.defineType` installs unless told otherwise. */
const DEFAULT_TYPE_CODE = "vehicle";

/** The limits a save is checked against (lengths in characters). */
const LIMITS = {
  /** A plate as typed, spaces included. */
  plate: 15,
  make: 60,
  model: 80,
  color: 40,
  /** The first model year a vehicle card takes; the last is next year. */
  firstModelYear: 1900,
  /** The first year an inspection or insurance end day may be in; an earlier one is a slip. */
  firstExpiryYear: 2000,
  /** How many years ahead of today such a day may be. */
  expiryYearsAhead: 15,
  /** The warning days of the expiring list. */
  warnDays: 366,
  listLimit: 1000,
} as const;

export {
  DEFAULT_TYPE_CODE,
  DEFAULT_WARN_DAYS,
  EXPIRY_KINDS,
  EXPIRY_STATUSES,
  LIMITS,
  PLATE_KINDS,
  VEHICLE_ENTITY,
};
