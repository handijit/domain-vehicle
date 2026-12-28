import { isLicensePlate } from "@handijitcom/tr";
import { describe, expect, test } from "vitest";

import {
  expiryOf,
  formatPlate,
  isValidVin,
  normalizeVin,
  plateKey,
  validateVehicleIdentity,
  VEHICLE_TEXTS,
} from "../../lib/index";
import type { PlateKind } from "../../lib/index";

const words = VEHICLE_TEXTS.identity;
const VIN = "WVWZZZ1JZ3W386752";

describe("plates", () => {
  test("a civil plate: checked, kept without spaces, shown in its three parts", () => {
    for (const [typed, key, shown] of [
      ["34abc123", "34ABC123", "34 ABC 123"],
      [" 06 a 1234 ", "06A1234", "06 A 1234"],
      ["35-ab-9999", "35AB9999", "35 AB 9999"],
      ["34 abı 12", "34ABI12", "34 ABI 12"],
    ] as const)
      expect(validateVehicleIdentity({ plate: typed })).toEqual({
        ok: true,
        plate: shown,
        plateKey: key,
        vin: null,
        issues: [],
      });
    for (const typed of [
      "99 ABC 1",
      "00 A 1234",
      "34 QWX 12",
      "34 ABÇ 12",
      "34",
    ])
      expect(validateVehicleIdentity({ plate: typed }).issues).toEqual([
        { field: "plate", message: words.plateInvalid },
      ]);
    expect(validateVehicleIdentity({ plate: "  " }).issues).toEqual([
      { field: "plate", message: words.plateRequired },
    ]);
    expect(validateVehicleIdentity({ plate: null }).issues).toEqual([
      { field: "plate", message: words.plateRequired },
    ]);
    // A plate left out is not checked.
    expect(validateVehicleIdentity({}).ok).toBe(true);
  });

  test("another plate: letters of any alphabet, digits, single spaces and hyphens", () => {
    const other = (plate: string) =>
      validateVehicleIdentity({ plate, plateKind: "other" });
    expect(other("cd  12-345")).toMatchObject({
      ok: true,
      plate: "CD 12-345",
      plateKey: "CD12345",
    });
    expect(other("мв 123")).toMatchObject({
      plate: "МВ 123",
      plateKey: "МВ123",
    });
    for (const plate of ["-AB 12", "AB--12", "AB.12", "A".repeat(16)])
      expect(other(plate).issues).toEqual([
        {
          field: "plate",
          message:
            "Plaka yalnız harf, rakam, boşluk ve tire içerebilir; en çok 15 karakter.",
        },
      ]);
    expect(
      validateVehicleIdentity({
        plate: "34 ABC 123",
        plateKind: "x" as PlateKind,
      }).issues
    ).toEqual([{ field: "plateKind", message: words.plateKindInvalid }]);
  });

  test("formatPlate and plateKey", () => {
    expect(formatPlate("34abc123")).toBe("34 ABC 123");
    expect(formatPlate(" gb  ab12 cde ")).toBe("GB AB12 CDE");
    expect(plateKey("34-abc 123")).toBe("34ABC123");
  });
});

describe("chassis numbers", () => {
  test("17 characters, the digits and the capital letters but I, O and Q", () => {
    expect(isValidVin(VIN)).toBe(true);
    expect(isValidVin("wvw zzz-1jz3w386752")).toBe(true);
    expect(normalizeVin("wvw zzz-1jz3w386752")).toBe(VIN);
    for (const vin of [
      VIN.slice(1),
      `${VIN}1`,
      "WVWZZZ1JZ3W38675I",
      "WVWZZZ1JZ3W38675O",
      "WVWZZZ1JZ3W38675Q",
      17,
    ])
      expect(isValidVin(vin)).toBe(false);
    expect(validateVehicleIdentity({ vin: "123" }).issues).toEqual([
      { field: "vin", message: words.vinInvalid },
    ]);
    // The words for "none" are no number, never one two vehicles share.
    for (const vin of ["yok", "Şasi no yok", "bilinmiyor.", "-", "..."])
      expect(validateVehicleIdentity({ vin }), vin).toMatchObject({
        ok: true,
        vin: null,
      });
    expect(validateVehicleIdentity({ vin: "YOK1" }).ok).toBe(false);
    expect(validateVehicleIdentity({ vin: " " })).toMatchObject({
      ok: true,
      vin: null,
    });
    expect(validateVehicleIdentity({ vin: null })).toMatchObject({
      ok: true,
      vin: null,
    });
  });
});

describe("fixed bugs (each test fails on the archive's rule)", () => {
  test("a letter whose capital is two letters never passes for plate or chassis letters", () => {
    // The archive upper-cased the whole text: "ß" became "SS", so "34 Aß 123" passed as the
    // civil plate 34 ASS 123 and a 16 character text ending in "ß" as a chassis number.
    expect(validateVehicleIdentity({ plate: "34 Aß 123" }).ok).toBe(false);
    expect(isValidVin(`${VIN.slice(0, 15)}ß`)).toBe(false);
    expect(isValidVin(`${VIN.slice(0, 15)}ﬀ`)).toBe(false);
    expect(plateKey("ß")).toBe("ß");
  });

  test("the Turkish capital İ is the plate letter I, as its lower case i and ı already were", () => {
    // The archive refused "34 ABİ 12" typed with Caps Lock on a Turkish keyboard, while it took
    // "34 abi 12" and "34 abı 12".
    expect(validateVehicleIdentity({ plate: "34 ABİ 12" })).toMatchObject({
      ok: true,
      plate: "34 ABI 12",
      plateKey: "34ABI12",
    });
    expect(plateKey("İi ı")).toBe("III");
  });
});

describe("random inputs", () => {
  // A seeded generator: the same inputs on every run and machine.
  let seed = 20261212;
  const random = (): number =>
    (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = (chars: string): string =>
    chars[Math.floor(random() * chars.length)]!;
  const PLATE_CHARS = "0123456789ABCPRSTUVYZabcıiİÇQWX -ß";
  const VIN_CHARS = "0123456789ABCDEFGHJKLMNPRSTUVWXYZabcioqIOQ -ß";
  const text = (chars: string, max: number): string =>
    Array.from({ length: Math.floor(random() * (max + 1)) }, () =>
      pick(chars)
    ).join("");

  test("a civil plate is valid exactly when its key has the shape tr checks, and it round-trips", () => {
    for (let i = 0; i < 5000; i++) {
      const typed = `${pick("01234578")}${pick("0123456789")}${text(PLATE_CHARS, 9)}`;
      const result = validateVehicleIdentity({ plate: typed });
      const key = plateKey(typed);
      expect(result.ok).toBe(key !== "" && isLicensePlate(key));
      if (result.ok) {
        expect(result.plateKey).toBe(key);
        expect(result.plateKey).toMatch(/^\d{2}[A-PR-VYZ]{1,3}\d{2,5}$/);
        expect(plateKey(result.plate!)).toBe(key);
        expect(validateVehicleIdentity({ plate: result.plate! }).plate).toBe(
          result.plate
        );
      }
    }
  }, 60_000);

  test("a chassis number is valid exactly when 17 characters of its alphabet remain", () => {
    for (let i = 0; i < 5000; i++) {
      const typed = text(VIN_CHARS, 20);
      const kept = normalizeVin(typed);
      expect(isValidVin(typed)).toBe(/^[A-HJ-NPR-Z0-9]{17}$/.test(kept));
      expect(kept).not.toMatch(/[\s-]/);
      expect(kept.length).toBeLessThanOrEqual(typed.length);
    }
  }, 60_000);
});

describe("expiryOf", () => {
  test("upcoming from the warning days to the end day, expired after, valid before", () => {
    expect(expiryOf("2026-11-12", "2026-11-12", 30)).toEqual({
      status: "upcoming",
      daysLeft: 0,
    });
    expect(expiryOf("2026-11-11", "2026-11-12", 30)).toEqual({
      status: "expired",
      daysLeft: -1,
    });
    expect(expiryOf("2026-12-12", "2026-11-12", 30).status).toBe("upcoming");
    expect(expiryOf("2026-12-13", "2026-11-12", 30).status).toBe("valid");
  });
});
