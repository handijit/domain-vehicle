import { fillText } from "@handijitcom/app-kit";
import type { FieldIssue } from "@handijitcom/data";
import { isLicensePlate } from "@handijitcom/tr";

import { LIMITS, PLATE_KINDS } from "./constants";
import { VEHICLE_TEXTS } from "./texts";
import type { VehicleTexts } from "./texts";
import type { PlateKind } from "../types/model";

// The province code, the letters and the digits of a civil plate kept without spaces.
const PLATE_PARTS = /^(\d{2})([A-Z]{1,3})(\d{2,5})$/;
// What an `other` plate may hold: letters of any alphabet, digits, single spaces and hyphens.
const OTHER_PLATE = /^[\p{L}\p{N}](?:[\p{L}\p{N}]|[ -](?=[\p{L}\p{N}]))*$/u;
// 49 CFR 565.13 (b), (g): 17 characters, the digits and the capital letters but I, O and Q.
// Source: https://www.law.cornell.edu/cfr/text/49/565.13 (the same rule as ISO 3779).
const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;

// The words written where a chassis number is not known ("yok", "şasi no yok", "bilinmiyor"),
// without their spaces; alone, or only signs, they are no number.
const NO_VIN =
  /^(?:[^\p{L}\p{N}]*|(?:[SŞ]ASI)?(?:NO|NUMARASI)?(?:YOK|BILINMIYOR|BILINMEYEN|OKUNMUYOR|OKUNMADI|BELIRSIZ)[^\p{L}\p{N}]*)$/u;

/**
 * A character in upper case, locale-independent and one character for one: every form of the
 * letter i (i, ı, İ) is the Latin I plates and chassis numbers use, and a letter whose capital is
 * two letters (ß, the ligature ﬀ) stays as it is, so it can never pass for plate or chassis
 * letters.
 */
const upperChar = (char: string): string => {
  if (char === "i" || char === "ı" || char === "İ") return "I";
  const upper = char.toUpperCase();
  return upper.length === char.length ? upper : char;
};

/** Spaces and hyphens removed, each character in upper case (`upperChar`). */
const compact = (value: string): string =>
  Array.from(value.replace(/[\s-]+/g, ""), upperChar).join("");

/**
 * A plate's key (ORTAK §6: upper case, no spaces): every space and hyphen removed and the letters
 * upper-cased, so a typed "34 abı 12", "34 ABİ 12" or "34-abi-12" is "34ABI12" (plates use the
 * Latin I, never the Turkish İ).
 */
const plateKey = (value: string): string => compact(value);

/**
 * A plate as it is shown: a civil plate's three parts with a space between them
 * ("34ABC123" → "34 ABC 123"); any other plate upper-cased with its runs of space made one.
 */
const formatPlate = (value: string): string => {
  const parts = PLATE_PARTS.exec(plateKey(value));
  return parts === null
    ? Array.from(value.trim().replace(/\s+/g, " "), upperChar).join("")
    : `${parts[1]} ${parts[2]} ${parts[3]}`;
};

/** A chassis number as it is kept: spaces and hyphens removed, upper case. */
const normalizeVin = (value: string): string => compact(value);

/** True when the value is a 17 character vehicle identification number (chassis number). */
const isValidVin = (value: unknown): boolean =>
  typeof value === "string" && VIN_PATTERN.test(normalizeVin(value));

/** What `validateVehicleIdentity` is given; a field left out is not checked. */
type VehicleIdentityInput = {
  readonly plate?: string | null;
  /** Default `tr`. */
  readonly plateKind?: PlateKind;
  /** Blank, null or a word for none ("yok", "bilinmiyor", "-"): no chassis number. */
  readonly vin?: string | null;
};

/** The checked identity: the values to keep, or the fields to correct. */
type VehicleIdentity = {
  readonly ok: boolean;
  /** The plate as shown ("34 ABC 123"); null when not given or wrong. */
  readonly plate: string | null;
  /** The plate without spaces ("34ABC123"), as an object's code keeps it; null likewise. */
  readonly plateKey: string | null;
  /** The chassis number; null when blank, not given or wrong. */
  readonly vin: string | null;
  readonly issues: readonly FieldIssue[];
};

/**
 * Checks a plate and a chassis number (service engine `vehicle.validate`): a civil plate by
 * `@handijitcom/tr`'s `isLicensePlate` (province 01–81, the 23 plate letters, one of six
 * layouts), any other plate by its characters, and a chassis number of 17 characters. Answers
 * the values formatted or the field errors with their sentences.
 */
const validateVehicleIdentity = (
  input: VehicleIdentityInput,
  texts: VehicleTexts = VEHICLE_TEXTS
): VehicleIdentity => {
  const words = texts.identity;
  const issues: FieldIssue[] = [];
  const kind = input.plateKind ?? "tr";
  let plate: string | null = null;
  let key: string | null = null;
  if (!(PLATE_KINDS as readonly string[]).includes(kind))
    issues.push({ field: "plateKind", message: words.plateKindInvalid });
  else if (input.plate !== undefined) {
    const typed = (input.plate ?? "").trim();
    if (typed === "")
      issues.push({ field: "plate", message: words.plateRequired });
    else if (kind === "tr") {
      if (isLicensePlate(plateKey(typed))) {
        key = plateKey(typed);
        plate = formatPlate(key);
      } else issues.push({ field: "plate", message: words.plateInvalid });
    } else {
      const shown = formatPlate(typed);
      if (shown.length <= LIMITS.plate && OTHER_PLATE.test(shown)) {
        plate = shown;
        key = plateKey(shown);
      } else
        issues.push({
          field: "plate",
          message: fillText(words.plateOtherInvalid, { max: LIMITS.plate }),
        });
    }
  }
  let vin: string | null = null;
  const typedVin = normalizeVin(input.vin ?? "");
  if (!NO_VIN.test(typedVin)) {
    if (isValidVin(typedVin)) vin = typedVin;
    else issues.push({ field: "vin", message: words.vinInvalid });
  }
  return { ok: issues.length === 0, plate, plateKey: key, vin, issues };
};

export {
  formatPlate,
  isValidVin,
  normalizeVin,
  plateKey,
  validateVehicleIdentity,
};
export type { VehicleIdentity, VehicleIdentityInput };
