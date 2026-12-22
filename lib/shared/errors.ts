import { isServiceError, ServiceError } from "@handijitcom/data";
import type {
  FieldIssue,
  ServiceErrorOptions,
  ServiceFailure,
} from "@handijitcom/data";

import type { VehicleTexts } from "./texts";

/**
 * Why an operation was refused, in the refusal codes every package shares (ORTAK §10):
 *
 * - `INVALID`: an input to correct (`fields` names each field and what to do).
 * - `NOT_FOUND`: the card or its object does not exist (any more).
 * - `BLOCKED`, `WRONG_STATUS`: a damage mark of another or a final record, or of the wrong state.
 * - `CONFLICT`: the plate or the chassis number is another vehicle's (`fields` names which,
 *   `details.objectId` that vehicle's object).
 * - `CONFLICT`, `WRONG_STATUS`, `BLOCKED`: the asset registry's refusal of the card's object
 *   (an engine's veto of a removal is `BLOCKED`), passed on with its `details.reason`.
 *
 * `details.reason` names the refusal (`VehicleRefusal`, or the asset registry's own). A stale
 * `version` is data's `VERSION_CONFLICT`.
 */
type VehicleErrorCode =
  "INVALID" | "NOT_FOUND" | "CONFLICT" | "WRONG_STATUS" | "BLOCKED";

/** The code of each refusal (`details.reason`): `invalid`, or the sentence's place in the texts. */
const VEHICLE_REFUSAL_CODES = Object.freeze({
  invalid: "INVALID",
  "common.versionRequired": "INVALID",
  "vehicles.notFound": "NOT_FOUND",
  "vehicles.objectNotFound": "NOT_FOUND",
  "vehicles.plateTaken": "CONFLICT",
  "vehicles.vinTaken": "CONFLICT",
  "damage.objectNotFound": "NOT_FOUND",
  "damage.notFound": "NOT_FOUND",
  "damage.otherSource": "BLOCKED",
  "damage.sourceFinal": "BLOCKED",
  "damage.alreadyClosed": "WRONG_STATUS",
  "damage.notRepaired": "WRONG_STATUS",
} as const satisfies Record<string, VehicleErrorCode>);

/** The refusal behind an error, in its `details.reason`. */
type VehicleRefusal = keyof typeof VEHICLE_REFUSAL_CODES;

/**
 * A refusal with a sentence for the user (`message`, Turkish by default, from the program's
 * texts), a `code` (ORTAK §10), the fields to correct and `details.reason`:
 * `@handijitcom/data`'s `ServiceError`, so the data process's bridge carries it to a screen with
 * its class, code, fields and details. A programmer's mistake (a wrong type) is a `TypeError`
 * instead.
 */
class VehicleError extends ServiceError<VehicleErrorCode> {
  constructor(
    message: string,
    code: VehicleErrorCode,
    options: ServiceErrorOptions = {}
  ) {
    super(message, code, options);
    this.name = "VehicleError";
  }
}

/** True for a `VehicleError`, also one from another copy of this package or another process. */
const isVehicleError = (value: unknown): value is VehicleError =>
  isServiceError(value, "VehicleError");

/** A `VehicleError` rebuilt from a failure that crossed a process (data's service client). */
const reviveVehicleError = (failure: ServiceFailure): VehicleError =>
  new VehicleError(failure.message, failure.code as VehicleErrorCode, {
    fields: failure.fields,
    details: failure.details,
  });

/** A refusal of several fields at once (`invalid`): the first issue's sentence is the message. */
const invalidFields = (
  issues: readonly FieldIssue[],
  fallback: string
): VehicleError =>
  new VehicleError(issues[0]?.message ?? fallback, "INVALID", {
    fields: [...issues],
    details: { reason: "invalid" },
  });

/**
 * A `VehicleError` for a refusal: the sentence at the reason's place in `texts`, its code, the
 * field to correct and `details.reason`.
 */
const vehicleError = (
  texts: VehicleTexts,
  reason: Exclude<VehicleRefusal, "invalid">,
  field?: string
): VehicleError => {
  const [section, key] = reason.split(".") as [string, string];
  const message = (texts as unknown as Record<string, Record<string, string>>)[
    section
  ]![key] as string;
  return new VehicleError(message, VEHICLE_REFUSAL_CODES[reason], {
    fields: field === undefined ? [] : [{ field, message }],
    details: { reason },
  });
};

export {
  invalidFields,
  isVehicleError,
  reviveVehicleError,
  VEHICLE_REFUSAL_CODES,
  VehicleError,
  vehicleError,
};
export type { VehicleErrorCode, VehicleRefusal };
