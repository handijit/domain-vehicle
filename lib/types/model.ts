import type {
  AssetTypeId,
  ObjectDetail,
  ObjectId,
  ObjectStatus,
} from "@handijitcom/domain-asset";

import type {
  EXPIRY_KINDS,
  EXPIRY_STATUSES,
  PLATE_KINDS,
} from "../shared/constants";
import type { VehicleBody } from "./damage";
import type { ProfileId } from "./ids";

/** How a plate is checked: a Turkish civil plate, or any other. */
type PlateKind = (typeof PLATE_KINDS)[number];
/** Which end day: the inspection, the traffic insurance or the casco. */
type ExpiryKind = (typeof EXPIRY_KINDS)[number];
/** Where an end day stands on a day. */
type ExpiryStatus = (typeof EXPIRY_STATUSES)[number];

/** One end day of a vehicle and where it stands today. */
type Expiry = {
  readonly kind: ExpiryKind;
  /** The last day it holds, `YYYY-MM-DD`. */
  readonly endsOn: string;
  readonly status: ExpiryStatus;
  /** Days from today: 0 on the end day, negative once past. */
  readonly daysLeft: number;
};

/** A vehicle card as stored (`vehicle_profile`). */
type VehicleProfile = {
  readonly id: ProfileId;
  /** The optimistic lock (ORTAK §3); it also moves when a save changes only the card's object. */
  readonly version: number;
  readonly objectId: ObjectId;
  readonly plateKind: PlateKind;
  readonly make: string;
  readonly model: string;
  /** Null when not known. */
  readonly modelYear: number | null;
  readonly color: string;
  /** The body type, which chooses the damage drawing; null when not known. */
  readonly bodyType: VehicleBody | null;
  /** The last day of the periodic inspection (muayene bitişi). */
  readonly inspectionDueOn: string | null;
  /** The last day of the compulsory traffic insurance policy. */
  readonly trafficInsuranceEndsOn: string | null;
  /** The last day of the casco policy. */
  readonly cascoEndsOn: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

/** A vehicle in a list: its card, its object's identity and its end days' standing today. */
type VehicleListRow = VehicleProfile & {
  readonly typeId: AssetTypeId;
  /** The plate as shown ("34 ABC 123"). */
  readonly plate: string;
  /** The plate as its object's code keeps it ("34ABC123"). */
  readonly plateKey: string;
  /** The chassis number (the object's second identity); null when none. */
  readonly vin: string | null;
  readonly name: string;
  readonly status: ObjectStatus;
  readonly branchId: string | null;
  /** The end days the card has, in `EXPIRY_KINDS` order. */
  readonly expiries: readonly Expiry[];
};

/** A vehicle with its asset object (owner, tenant, last odometer reading, custom fields). */
type Vehicle = VehicleListRow & {
  readonly object: ObjectDetail;
};

/** A page of vehicles (`vehicles.list`). */
type VehiclePage = {
  readonly rows: readonly VehicleListRow[];
  /** Every match, beyond the page. */
  readonly total: number;
};

/** A row of the expiring list: one end day of one vehicle. */
type ExpiringRow = Expiry & {
  readonly profileId: ProfileId;
  readonly objectId: ObjectId;
  readonly plate: string;
  readonly make: string;
  readonly model: string;
  readonly branchId: string | null;
};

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
};
