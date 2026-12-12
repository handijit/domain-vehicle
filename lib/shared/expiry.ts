import { daysBetween } from "@handijitcom/date";

import type { ExpiryStatus } from "../types/model";

/** Where an end day stands on a day (`expiryOf`). */
type ExpiryState = {
  readonly status: ExpiryStatus;
  /** Days from `today` to the end day: 0 on the day itself, negative once it is past. */
  readonly daysLeft: number;
};

/**
 * Where an end day stands on `today` (both `YYYY-MM-DD`, the company's calendar): `upcoming` from
 * `warnDays` days before it up to the end day itself (0 days left), `expired` from the next day,
 * `valid` before the warning days. An end day is the last day the inspection or the policy holds.
 */
const expiryOf = (
  endsOn: string,
  today: string,
  warnDays: number
): ExpiryState => {
  const daysLeft = daysBetween(today, endsOn);
  const status: ExpiryStatus =
    daysLeft < 0 ? "expired" : daysLeft <= warnDays ? "upcoming" : "valid";
  return { status, daysLeft };
};

export { expiryOf };
export type { ExpiryState };
