import type {
  AssetTypeId,
  ObjectId,
  ObjectInput,
} from "@handijitcom/domain-asset";

import type { VehicleBody } from "./damage";
import type { ProfileId } from "./ids";
import type { ExpiryKind, PlateKind } from "./model";

/**
 * A vehicle card to save, with its asset object. On a change, a field left out keeps its stored
 * value and `null` clears it.
 */
type VehicleInput = {
  readonly id: ProfileId | null;
  /** The card's version read (ORTAK §3): required with an `id`, refused (`INVALID`) without. */
  readonly version?: number;
  /**
   * A new card for an object already saved (`asset.objects.save`); absent or null for a new
   * object of `typeId`. A card's object never changes.
   */
  readonly objectId?: ObjectId | null;
  /** The vehicle type of a new object (`vehicles.defineType`). */
  readonly typeId?: AssetTypeId;
  /** The plate, kept as the object's code; required for a new object. */
  readonly plate?: string;
  /** Default `tr` for a new card. */
  readonly plateKind?: PlateKind;
  /** The chassis number, kept as the object's second identity. */
  readonly vin?: string | null;
  /** The object's name ("Servis 1"). */
  readonly name?: string;
  /** The object's branch. */
  readonly branchId?: string | null;
  /**
   * The object's custom values (the sector's fields of the vehicle type), merged over the
   * stored ones by the asset registry; absent keeps them.
   */
  readonly custom?: ObjectInput["custom"];
  readonly make?: string;
  readonly model?: string;
  /** 1900 to next year. */
  readonly modelYear?: number | null;
  readonly color?: string;
  /** The body type, which chooses the damage drawing; null when not known. */
  readonly bodyType?: VehicleBody | null;
  readonly inspectionDueOn?: string | null;
  readonly trafficInsuranceEndsOn?: string | null;
  readonly cascoEndsOn?: string | null;
};

/** What `vehicles.list` filters by. */
type VehicleListInput = {
  /** A plate (with or without spaces), a chassis number, a make or a model, or part of one. */
  readonly query?: string;
  /**
   * The branches a user may see (`access`'s scope values): absent or null for every vehicle, a
   * list for the vehicles of those branches and the ones of no branch.
   */
  readonly branchIds?: readonly string[] | null;
  /** Default 100, at most 1 000. */
  readonly limit?: number;
  readonly offset?: number;
};

/** What `vehicles.expiring` asks. */
type ExpiringInput = {
  /** The day it is asked for; default the company's today. */
  readonly on?: string;
  /** The end days within this many days, and every past one; default 30, at most 366. */
  readonly withinDays?: number;
  /** Default every kind. */
  readonly kinds?: readonly ExpiryKind[];
  /** As in `VehicleListInput`. */
  readonly branchIds?: readonly string[] | null;
};

export type { ExpiringInput, VehicleInput, VehicleListInput };
