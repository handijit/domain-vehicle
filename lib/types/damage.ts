import type { Id } from "@handijitcom/data";
import type { ObjectId } from "@handijitcom/domain-asset";

import type {
  DAMAGE_PARTS,
  DAMAGE_SIZES,
  MARK_KINDS,
  SKETCH_VIEWS,
  VEHICLE_BODIES,
} from "../shared/damage/constants";

/** A damage or paint mark (`vehicle_damage_mark`). */
type DamageMarkId = Id<"vehicle.damage_mark">;
/** The body type whose drawing a vehicle uses. */
type VehicleBody = (typeof VEHICLE_BODIES)[number];
/** One view of the drawing. */
type SketchView = (typeof SKETCH_VIEWS)[number];
/** A part of a vehicle. */
type DamagePartCode = (typeof DAMAGE_PARTS)[number];
/** What a mark says: a damage, or a panel's paint state. */
type MarkKind = (typeof MARK_KINDS)[number];
/** How large a damage is. */
type DamageSize = (typeof DAMAGE_SIZES)[number];

/** A reference to another package's record (ORTAK §2): `{ type: "trip.handover", id }`. */
type Ref = {
  readonly type: string;
  readonly id: string;
};

/**
 * Where on its part a mark was put, in thousandths of the part's width and height in that view
 * (0–1 000, from the top left): it stays on the part when the vehicle's body type is corrected.
 */
type DamagePoint = {
  readonly view: SketchView;
  readonly x: number;
  readonly y: number;
};

/** What a mark says, wherever it comes from: a form, a row, a kept document. */
type DamageItem = {
  readonly partCode: DamagePartCode;
  readonly kind: MarkKind;
  /** Null when not said; always null for a paint state. */
  readonly size: DamageSize | null;
  /** A paint state's measured thickness in whole micrometres; null when not measured. */
  readonly thicknessUm: number | null;
  /** Null when it was chosen from the list of parts. */
  readonly point: DamagePoint | null;
  readonly note: string;
};

/** A mark as it is drawn and listed. */
type SketchMark = DamageItem & {
  /** Drawn filled, and called new in the list; default false. */
  readonly isNew?: boolean;
};

/** A stored mark. */
type DamageMark = DamageItem & {
  readonly id: DamageMarkId;
  readonly version: number;
  readonly objectId: ObjectId;
  /** The record it was found at: a handover, an appraisal, the vehicle's card. */
  readonly source: Ref;
  readonly foundAt: string;
  /** Null while the vehicle has it. */
  readonly closedAt: string | null;
  /** How it ended: repaired, or a later paint state of the panel took its place. */
  readonly closedBy: "repair" | "later_state" | null;
  readonly closeNote: string;
};

/** A mark to save. On a change every field is given: the form's whole mark. */
type DamageMarkInput = Partial<DamageItem> &
  Pick<DamageItem, "partCode" | "kind"> & {
    readonly id: DamageMarkId | null;
    /** The version read (ORTAK §3); required with an `id`. */
    readonly version?: number;
  };

/** Which record marks are written on, and when the vehicle was looked at. */
type DamageTarget = {
  readonly objectId: ObjectId;
  readonly source: Ref;
  /** When the vehicle was looked at (ISO 8601 UTC); default now. */
  readonly foundAt?: string;
};

/** What a step of a wizard writes at once. */
type DamageRecordInput = DamageTarget & {
  readonly marks: readonly DamageMarkInput[];
  /** The marks of this same record that were taken off again. */
  readonly removed?: readonly {
    readonly id: DamageMarkId;
    readonly version: number;
  }[];
};

/** A look at the vehicle: the record it was made on and when. */
type DamageMoment = {
  readonly source: Ref;
  readonly at: string;
};

/** What `damage.list` answers: the open marks, those of a moment, or the whole history. */
type DamageListInput = {
  readonly objectId: ObjectId;
  /** The marks the vehicle had at that look, its own among them. */
  readonly asOf?: DamageMoment;
  /** Closed marks too; ignored with `asOf`. */
  readonly withClosed?: boolean;
};

/** Two looks at one vehicle, side by side. */
type DamageComparison = {
  /** There at both. */
  readonly kept: readonly DamageMark[];
  /** Not there at the first look, there at the second. */
  readonly added: readonly DamageMark[];
  /** There at the first look, closed by the second. */
  readonly closed: readonly DamageMark[];
};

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
};
