// The closed lists of the damage and paint marks: the drawings, the parts, the kinds and sizes.

/** The body types there is a drawing of. */
const VEHICLE_BODIES = ["sedan", "hatchback", "suv", "van", "pickup"] as const;

/** The body drawn for a card that does not say. */
const DEFAULT_BODY = "sedan";

/** The five views of a drawing, as they are laid out: the two sides, then front, top and rear. */
const SKETCH_VIEWS = ["left", "right", "front", "top", "rear"] as const;

/** The thirteen painted body panels: the parts a paint state can be given to. */
const VEHICLE_PARTS = [
  "front_bumper",
  "hood",
  "roof",
  "trunk_lid",
  "rear_bumper",
  "left_front_fender",
  "left_front_door",
  "left_rear_door",
  "left_rear_fender",
  "right_front_fender",
  "right_front_door",
  "right_rear_door",
  "right_rear_fender",
] as const;

/**
 * Every part a damage can be on: the body panels, the glass, mirrors, lights and wheels, and the
 * two places no drawing shows (the interior and the underbody), which only the list offers.
 */
const DAMAGE_PARTS = [
  ...VEHICLE_PARTS,
  "windscreen",
  "rear_window",
  "left_windows",
  "right_windows",
  "left_mirror",
  "right_mirror",
  "left_headlight",
  "right_headlight",
  "left_taillight",
  "right_taillight",
  "left_front_wheel",
  "left_rear_wheel",
  "right_front_wheel",
  "right_rear_wheel",
  "interior",
  "underbody",
] as const;

/** What can be wrong at a point of a part. */
const DAMAGE_KINDS = [
  "scratched",
  "dented",
  "cracked",
  "broken",
  "missing",
] as const;

/** What a whole panel's paint is: one state a panel at a time. */
const PAINT_KINDS = [
  "original",
  "local_painted",
  "painted",
  "replaced",
] as const;

/** The one list of a mark's kinds: the damages, then the paint states. */
const MARK_KINDS = [...DAMAGE_KINDS, ...PAINT_KINDS] as const;

/** How large a damage is: up to 2 cm, 2 to 10 cm, larger. */
const DAMAGE_SIZES = ["small", "medium", "large"] as const;

/**
 * The entity a mark is referred to by from other packages (ORTAK §2): the owner of its photos in
 * `@handijitcom/domain-attachment`.
 */
const DAMAGE_MARK_ENTITY = "vehicle.damage_mark";

/** A mark's limits. A point is in thousandths of its part's width and height. */
const DAMAGE_LIMITS = {
  note: 500,
  point: 1000,
  /** A paint thickness in whole micrometres. */
  thicknessUm: 2000,
} as const;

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
};
