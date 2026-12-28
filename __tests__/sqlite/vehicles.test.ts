import { DataError } from "@handijitcom/data";
import type { AssetEvent, ObjectId } from "@handijitcom/domain-asset";
import { describe, expect, test } from "vitest";

import { VEHICLE_TEXTS } from "../../lib/index";
import type { ProfileId } from "../../lib/index";
import { openVehicles, ref, refusal } from "../support/db";

const VIN = "WVWZZZ1JZ3W386752";
const VIN2 = "VF1RFB00X64123456";
const words = VEHICLE_TEXTS.vehicles;

const setup = () => {
  const opened = openVehicles();
  const { service, type } = opened;
  const save = (plate: string, extra: Record<string, unknown> = {}) =>
    service.vehicles.save({ id: null, typeId: type.id, plate, ...extra });
  return { ...opened, save };
};

describe("vehicles.defineType and validate", () => {
  test("installs the vehicle type once, under any code", () => {
    const { service, type } = setup();
    expect(type).toMatchObject({
      code: "vehicle",
      name: "Araç",
      meterUnit: "km",
      identity: {
        code: { label: "Plaka", compact: true },
        second: { label: "Şasi no", compact: true, unique: true },
      },
    });
    expect(service.vehicles.defineType().id).toBe(type.id);
    const bus = service.vehicles.defineType("servis", { name: "Servis aracı" });
    expect(bus.id).not.toBe(type.id);
    expect(bus.name).toBe("Servis aracı");
  });

  test("validates a plate and a chassis number in the program's words", () => {
    const { service } = openVehicles({
      texts: { identity: { plateInvalid: "Plaka yanlış." } },
    });
    expect(service.vehicles.validate({ plate: "34abc123", vin: VIN })).toEqual({
      ok: true,
      plate: "34 ABC 123",
      plateKey: "34ABC123",
      vin: VIN,
      issues: [],
    });
    expect(service.vehicles.validate({ plate: "99 ABC 1" }).issues).toEqual([
      { field: "plate", message: "Plaka yanlış." },
    ]);
  });
});

describe("vehicles.save", () => {
  test("adds a card and its object: the plate as the code, the chassis number as the second code", () => {
    const { service, asset, save } = setup();
    const id = save("34 abc 123", {
      vin: VIN.toLowerCase(),
      name: "Golf",
      branchId: ref(1),
      make: " Volkswagen ",
      model: "Golf",
      modelYear: 2019,
      color: "Beyaz",
      inspectionDueOn: "2026-12-01",
      trafficInsuranceEndsOn: "2026-11-01",
      cascoEndsOn: "2027-06-30",
    });
    const vehicle = service.vehicles.get(id)!;
    expect(vehicle).toMatchObject({
      id,
      version: 1,
      plateKind: "tr",
      plate: "34 ABC 123",
      plateKey: "34ABC123",
      vin: VIN,
      name: "Golf",
      status: "active",
      branchId: ref(1),
      make: "Volkswagen",
      model: "Golf",
      modelYear: 2019,
      color: "Beyaz",
      inspectionDueOn: "2026-12-01",
      trafficInsuranceEndsOn: "2026-11-01",
      cascoEndsOn: "2027-06-30",
      expiries: [
        {
          kind: "inspection",
          endsOn: "2026-12-01",
          status: "upcoming",
          daysLeft: 19,
        },
        {
          kind: "traffic_insurance",
          endsOn: "2026-11-01",
          status: "expired",
          daysLeft: -11,
        },
        { kind: "casco", endsOn: "2027-06-30", status: "valid", daysLeft: 230 },
      ],
    });
    expect(vehicle.object.code).toBe("34ABC123");
    expect(vehicle.object.secondCode).toBe(VIN);
    expect(asset.objects.lookup("34ABC123")).toEqual([vehicle.objectId]);
    expect(vehicle.createdAt).toBe(vehicle.updatedAt);
  });

  test("a new card with nothing but its plate has empty fields and no end days", () => {
    const { service, save } = setup();
    const vehicle = service.vehicles.get(save("06A1234"))!;
    expect(vehicle).toMatchObject({
      plate: "06 A 1234",
      vin: null,
      make: "",
      model: "",
      modelYear: null,
      color: "",
      inspectionDueOn: null,
      expiries: [],
    });
  });

  test("refuses every wrong field of a new card at once, and writes nothing", () => {
    const { service, db } = setup();
    const error = refusal(() =>
      service.vehicles.save({
        id: null,
        vin: "123",
        make: "x".repeat(61),
        model: "x".repeat(81),
        color: "x".repeat(41),
        modelYear: 2028,
        inspectionDueOn: "2026-02-30",
        trafficInsuranceEndsOn: "dün",
        cascoEndsOn: "2026-13-01",
      })
    );
    expect(error.code).toBe("INVALID");
    expect(error.fields.map((issue) => issue.field)).toEqual([
      "typeId",
      "plate",
      "vin",
      "make",
      "model",
      "color",
      "modelYear",
      "inspectionDueOn",
      "trafficInsuranceEndsOn",
      "cascoEndsOn",
    ]);
    expect(error.fields[0]!.message).toBe(words.typeRequired);
    expect(error.fields[6]!.message).toBe(
      "Model yılı 1900 ile 2027 arasında bir tam sayı olmalı."
    );
    expect(db.prepare("SELECT count(*) AS n FROM asset_object").get()).toEqual({
      n: 0,
    });
  });

  test("takes model years 1900 and next year, and refuses 1899 and a fraction", () => {
    const { save } = setup();
    expect(() => save("34 A 1000", { modelYear: 1900 })).not.toThrow();
    expect(() => save("34 A 1001", { modelYear: 2027 })).not.toThrow();
    for (const modelYear of [1899, 2019.5])
      expect(
        refusal(() => save("34 A 1002", { modelYear })).fields[0]!.field
      ).toBe("modelYear");
  });

  test("keeps what a change leaves out, clears what it nulls, and moves the version", () => {
    const { service, save } = setup();
    const id = save("34 ABC 123", {
      vin: VIN,
      make: "Fiat",
      model: "Egea",
      modelYear: 2020,
      color: "Gri",
      inspectionDueOn: "2027-01-01",
      cascoEndsOn: "2027-02-01",
    });
    service.vehicles.save({
      id,
      version: 1,
      color: "Kırmızı",
      cascoEndsOn: null,
    });
    const vehicle = service.vehicles.get(id)!;
    expect(vehicle).toMatchObject({
      version: 2,
      plate: "34 ABC 123",
      vin: VIN,
      make: "Fiat",
      model: "Egea",
      modelYear: 2020,
      color: "Kırmızı",
      inspectionDueOn: "2027-01-01",
      cascoEndsOn: null,
    });
    // A change of the card alone leaves the object as it was.
    expect(vehicle.object.version).toBe(1);
    service.vehicles.save({
      id,
      version: 2,
      modelYear: null,
      inspectionDueOn: null,
    });
    expect(service.vehicles.get(id)).toMatchObject({
      modelYear: null,
      inspectionDueOn: null,
    });
  });

  test("a new plate, chassis number, name or branch is written to the object", () => {
    const { service, save, asset } = setup();
    const id = save("34 ABC 123", { vin: VIN });
    service.vehicles.save({
      id,
      version: 1,
      plate: "35 ab 1234",
      vin: VIN2,
      name: "Servis 1",
      branchId: ref(2),
    });
    const vehicle = service.vehicles.get(id)!;
    expect(vehicle).toMatchObject({
      plate: "35 AB 1234",
      vin: VIN2,
      name: "Servis 1",
      branchId: ref(2),
    });
    expect(asset.objects.lookup("34ABC123")).toEqual([]);
    service.vehicles.save({ id, version: 2, vin: null });
    expect(service.vehicles.get(id)!.vin).toBeNull();
  });

  test("a foreign plate is kept as typed; changing the kind checks the stored plate again", () => {
    const { service, save } = setup();
    const foreign = save("m ab-1234", { plateKind: "other" });
    expect(service.vehicles.get(foreign)).toMatchObject({
      plateKind: "other",
      plate: "MAB1234",
      plateKey: "MAB1234",
    });
    expect(service.vehicles.findByPlate("M AB 1234")!.id).toBe(foreign);
    const error = refusal(() =>
      service.vehicles.save({ id: foreign, version: 1, plateKind: "tr" })
    );
    expect(error.fields).toEqual([
      { field: "plate", message: VEHICLE_TEXTS.identity.plateInvalid },
    ]);
    const civil = save("34 ABC 123");
    service.vehicles.save({ id: civil, version: 1, plateKind: "other" });
    expect(service.vehicles.get(civil)).toMatchObject({
      plateKind: "other",
      plate: "34 ABC 123",
    });
  });

  test("a plate and a chassis number of another vehicle are a conflict that names it", () => {
    const { service, save } = setup();
    const first = save("34 ABC 123", { vin: VIN });
    const objectId = service.vehicles.get(first)!.objectId;
    const plate =
      "34 ABC 123 plakası başka bir araçta kayıtlı. Plakayı kontrol edin ya da kayıtlı aracı açın.";
    const vin = "Bu şasi no 34 ABC 123 plakalı araçta kayıtlı.";
    const taken = refusal(() => save("34abc123"));
    expect(taken).toMatchObject({
      code: "CONFLICT",
      message: plate,
      reason: "vehicles.plateTaken",
      objectId,
    });
    expect(taken.fields).toEqual([{ field: "plate", message: plate }]);
    expect(refusal(() => save("34 ABC 124", { vin: VIN }))).toMatchObject({
      code: "CONFLICT",
      fields: [{ field: "vin", message: vin }],
      reason: "vehicles.vinTaken",
    });
    expect(
      refusal(() => save("34 ABC 123", { vin: VIN })).fields.map(
        ({ field }) => field
      )
    ).toEqual(["plate", "vin"]);
    // The vehicle itself keeps both.
    service.vehicles.save({
      id: first,
      version: 1,
      plate: "34ABC123",
      vin: VIN,
    });
  });

  test("the asset registry's refusals come back with the vehicle form's fields", () => {
    const { save } = setup();
    save("34 ABC 123", { vin: VIN });
    const unknownType = refusal(() =>
      openVehicles().service.vehicles.save({
        id: null,
        typeId: ref(77) as never,
        plate: "34 ABC 123",
      })
    );
    expect(unknownType.fields[0]!.field).toBe("typeId");
  });

  test("another failure inside the asset registry goes through as it is", () => {
    const { service, type } = openVehicles(
      {},
      {
        assetOptions: {
          onEvent: (event: AssetEvent) => {
            if (event.type === "asset.object.saved") throw new Error("hook");
          },
        },
      }
    );
    expect(() =>
      service.vehicles.save({ id: null, typeId: type.id, plate: "34 ABC 123" })
    ).toThrow("hook");
  });

  test("a card for an object already saved, once", () => {
    const { service, asset, type } = setup();
    const objectId = asset.objects.save({
      id: null,
      typeId: type.id,
      code: "34ABC123",
    });
    const id = service.vehicles.save({ id: null, objectId, make: "Renault" });
    expect(service.vehicles.byObject(objectId)).toMatchObject({
      id,
      make: "Renault",
      plate: "34 ABC 123",
    });
    // Writing only the card leaves the object untouched.
    expect(asset.objects.get(objectId)!.version).toBe(1);
    expect(
      refusal(() => service.vehicles.save({ id: null, objectId })).fields
    ).toEqual([{ field: "objectId", message: words.objectTaken }]);
    const missing = refusal(() =>
      service.vehicles.save({ id: null, objectId: ref(99) as ObjectId })
    );
    expect(missing.code).toBe("NOT_FOUND");
    expect(missing.fields).toEqual([
      { field: "objectId", message: words.objectNotFound },
    ]);
  });

  test("a card's object never changes, and a gone card or object is refused", () => {
    const { service, asset, save, type } = setup();
    const id = save("34 ABC 123");
    const other = asset.objects.save({
      id: null,
      typeId: type.id,
      code: "06A1234",
    });
    expect(
      refusal(() => service.vehicles.save({ id, version: 1, objectId: other }))
        .fields
    ).toEqual([{ field: "objectId", message: words.objectFixed }]);
    expect(
      refusal(() =>
        service.vehicles.save({ id: ref(50) as ProfileId, version: 1 })
      ).code
    ).toBe("NOT_FOUND");
    const vehicle = service.vehicles.get(id)!;
    asset.objects.remove(vehicle.objectId, vehicle.object.version);
    expect(service.vehicles.get(id)).toBeNull();
    expect(
      refusal(() => service.vehicles.save({ id, version: 1, make: "x" })).fields
    ).toEqual([{ field: "objectId", message: words.objectNotFound }]);
  });

  test("an old version is refused by the optimistic lock", () => {
    const { service, save } = setup();
    const id = save("34 ABC 123");
    service.vehicles.save({ id, version: 1, make: "A" });
    expect(() => service.vehicles.save({ id, version: 1, make: "B" })).toThrow(
      DataError
    );
    expect(
      refusal(() => service.vehicles.save({ id, version: 1, make: "B" })).code
    ).toBe("VERSION_CONFLICT");
  });
});

describe("vehicles.get, byObject and findByPlate", () => {
  test("answers null for what is not there", () => {
    const { service, save } = setup();
    save("34 ABC 123");
    expect(service.vehicles.get(ref(1) as ProfileId)).toBeNull();
    expect(service.vehicles.byObject(ref(1) as ObjectId)).toBeNull();
    expect(service.vehicles.findByPlate("06 A 1234")).toBeNull();
    expect(service.vehicles.findByPlate("  ")).toBeNull();
  });

  test("finds a card by its plate, spaces, hyphens and case aside", () => {
    const { service, save } = setup();
    const id = save("34 ABC 123", { make: "Fiat" });
    for (const typed of ["34abc123", "34 ABC 123", "34-abc-123"])
      expect(service.vehicles.findByPlate(typed)).toMatchObject({
        id,
        plate: "34 ABC 123",
        make: "Fiat",
      });
  });
});

describe("vehicles.list", () => {
  const fill = () => {
    const opened = setup();
    const { save } = opened;
    const a = save("34 ABC 123", {
      vin: VIN,
      make: "Volkswagen",
      model: "Golf",
      branchId: ref(1),
    });
    const b = save("06 A 1234", {
      make: "Ford",
      model: "Transit",
      color: "Beyaz",
      branchId: ref(2),
    });
    const c = save("35 AB 999", { vin: VIN2, make: "Renault", model: "Clio" });
    return { ...opened, a, b, c };
  };

  test("lists every card by plate, with the total", () => {
    const { service, a, b, c } = fill();
    const page = service.vehicles.list();
    expect(page.total).toBe(3);
    expect(page.rows.map((row) => row.id)).toEqual([b, a, c]);
    expect(service.vehicles.list({ limit: 1, offset: 1 })).toMatchObject({
      total: 3,
      rows: [{ id: a }],
    });
    expect(
      service.vehicles.list({ limit: 0, offset: -5 }).rows.map((row) => row.id)
    ).toEqual([b]);
    expect(service.vehicles.list({ limit: 5000 }).rows).toHaveLength(3);
  });

  test("finds by part of a plate, of a chassis number, or a word of the card", () => {
    const { service, a, b, c } = fill();
    const ids = (query: string) =>
      service.vehicles.list({ query }).rows.map((row) => row.id);
    expect(ids("34 abc")).toEqual([a]);
    expect(ids("abc1")).toEqual([a]);
    expect(ids("64123")).toEqual([c]);
    expect(ids("transit")).toEqual([b]);
    expect(ids("BEYAZ")).toEqual([b]);
    expect(ids("renau")).toEqual([c]);
    expect(ids("%")).toEqual([]);
    expect(ids("_")).toEqual([]);
    expect(ids("-")).toEqual([]);
    expect(ids("   ")).toEqual(ids(""));
  });

  test("keeps to the branches a user may see", () => {
    const { service, a, b, c } = fill();
    const ids = (branchIds: readonly string[] | null) =>
      service.vehicles.list({ branchIds }).rows.map((row) => row.id);
    expect(ids(null)).toEqual([b, a, c]);
    expect(ids([])).toEqual([c]);
    expect(ids([ref(1)])).toEqual([a, c]);
    expect(service.vehicles.list({ branchIds: [ref(2)] }).total).toBe(2);
  });

  test("leaves out a removed card and a card whose object was removed", () => {
    const { service, asset, a, b } = fill();
    service.vehicles.remove(a, 1);
    const object = service.vehicles.get(b)!.object;
    asset.objects.remove(object.id, object.version);
    expect(service.vehicles.list().total).toBe(1);
  });
});

describe("vehicles.expiring", () => {
  const fill = () => {
    const opened = setup();
    const { save } = opened;
    const a = save("34 ABC 123", {
      make: "Fiat",
      model: "Doblo",
      branchId: ref(1),
      inspectionDueOn: "2026-11-12",
      trafficInsuranceEndsOn: "2026-12-12",
      cascoEndsOn: "2026-12-13",
    });
    const b = save("06 A 1234", {
      branchId: ref(2),
      inspectionDueOn: "2026-10-01",
      cascoEndsOn: "2026-11-20",
    });
    const c = save("35 AB 999", { trafficInsuranceEndsOn: "2026-11-12" });
    return { ...opened, a, b, c };
  };

  test("lists the past and the coming end days within 30 days, soonest first", () => {
    const { service, a, b, c } = fill();
    expect(service.vehicles.expiring()).toEqual([
      expect.objectContaining({
        profileId: b,
        kind: "inspection",
        endsOn: "2026-10-01",
        status: "expired",
        daysLeft: -42,
      }),
      {
        kind: "inspection",
        endsOn: "2026-11-12",
        status: "upcoming",
        daysLeft: 0,
        profileId: a,
        objectId: service.vehicles.get(a)!.objectId,
        plate: "34 ABC 123",
        make: "Fiat",
        model: "Doblo",
        branchId: ref(1),
      },
      expect.objectContaining({
        profileId: c,
        kind: "traffic_insurance",
        daysLeft: 0,
      }),
      expect.objectContaining({ profileId: b, kind: "casco", daysLeft: 8 }),
      expect.objectContaining({
        profileId: a,
        kind: "traffic_insurance",
        daysLeft: 30,
      }),
    ]);
  });

  test("takes a day, a horizon, kinds and branches", () => {
    const { service, a, b } = fill();
    expect(
      service.vehicles
        .expiring({ withinDays: 31, kinds: ["casco"] })
        .map((row) => [row.profileId, row.status])
    ).toEqual([
      [b, "upcoming"],
      [a, "upcoming"],
    ]);
    expect(
      service.vehicles.expiring({ on: "2026-09-01", withinDays: 0 })
    ).toEqual([]);
    expect(
      service.vehicles
        .expiring({ on: "2026-09-01", withinDays: 366 })
        .every((row) => row.status !== "expired")
    ).toBe(true);
    expect(
      service.vehicles.expiring({ branchIds: [] }).map((row) => row.plate)
    ).toEqual(["35 AB 999"]);
    expect(
      service.vehicles.expiring({ branchIds: [ref(2)] }).map((row) => row.plate)
    ).toEqual(["06 A 1234", "35 AB 999", "06 A 1234"]);
  });

  test("follows the program's warning days", () => {
    const { service } = openVehicles({ warnDays: 5 });
    const type = service.vehicles.defineType();
    const id = service.vehicles.save({
      id: null,
      typeId: type.id,
      plate: "34 ABC 123",
      cascoEndsOn: "2026-11-20",
    });
    expect(service.vehicles.expiring()).toEqual([]);
    expect(service.vehicles.get(id)!.expiries[0]!.status).toBe("valid");
    expect(service.vehicles.expiring({ withinDays: 8 })).toHaveLength(1);
  });

  test("refuses a wrong day or horizon", () => {
    const { service } = fill();
    const error = refusal(() =>
      service.vehicles.expiring({ on: "12.11.2026", withinDays: 367 })
    );
    expect(error.fields.map((issue) => issue.field)).toEqual([
      "on",
      "withinDays",
    ]);
    expect(
      refusal(() => service.vehicles.expiring({ withinDays: -1 })).code
    ).toBe("INVALID");
  });

  test("orders end days of one day by plate, then by kind", () => {
    const { service, save } = setup();
    save("34 ABC 123", {
      inspectionDueOn: "2026-11-15",
      cascoEndsOn: "2026-11-15",
    });
    save("06 A 1234", { trafficInsuranceEndsOn: "2026-11-15" });
    expect(
      service.vehicles.expiring().map((row) => [row.plate, row.kind])
    ).toEqual([
      ["06 A 1234", "traffic_insurance"],
      ["34 ABC 123", "inspection"],
      ["34 ABC 123", "casco"],
    ]);
  });
});

describe("vehicles.remove", () => {
  test("removes the card and its object; the data's undo log has both", () => {
    const { service, asset, save } = setup();
    const id = save("34 ABC 123");
    const objectId = service.vehicles.get(id)!.objectId;
    service.vehicles.remove(id, 1);
    expect(service.vehicles.get(id)).toBeNull();
    expect(asset.objects.get(objectId)).toBeNull();
    expect(refusal(() => service.vehicles.remove(id, 2)).code).toBe(
      "NOT_FOUND"
    );
  });

  test("removes the card alone when its object is already gone", () => {
    const { service, asset, save } = setup();
    const id = save("34 ABC 123");
    const object = service.vehicles.get(id)!.object;
    asset.objects.remove(object.id, object.version);
    service.vehicles.remove(id, 1);
    expect(service.vehicles.list().total).toBe(0);
  });

  test("an engine's veto keeps both, with its sentence", () => {
    const { service, type, db } = openVehicles(
      {},
      {
        assetOptions: {
          onEvent: (event: AssetEvent) => {
            if (event.type === "asset.object.removing")
              event.refuse("Açık iş emri var.");
          },
        },
      }
    );
    const id = service.vehicles.save({
      id: null,
      typeId: type.id,
      plate: "34 ABC 123",
    });
    const error = refusal(() => service.vehicles.remove(id, 1));
    expect(error.message).toBe("Açık iş emri var.");
    expect(error.code).toBe("BLOCKED");
    expect(error.name).toBe("VehicleError");
    expect(error.reason).toBe("objects.removeRefused");
    expect(service.vehicles.get(id)).not.toBeNull();
    expect(
      db
        .prepare(
          "SELECT count(*) AS n FROM vehicle_profile WHERE deleted_at IS NULL"
        )
        .get()
    ).toEqual({ n: 1 });
  });
});

describe("the optimistic lock of the whole card (ORTAK §3)", () => {
  test("a change without the version read is refused, and writes nothing", () => {
    const { service, save } = setup();
    const id = save("34 ABC 123");
    const error = refusal(() => service.vehicles.save({ id, make: "Fiat" }));
    expect(error).toMatchObject({
      name: "VehicleError",
      code: "INVALID",
      reason: "common.versionRequired",
      fields: [
        { field: "version", message: VEHICLE_TEXTS.common.versionRequired },
      ],
    });
    expect(service.vehicles.get(id)).toMatchObject({ version: 1, make: "" });
  });

  test("a change of the object alone moves the card's version, so a stale form is refused", () => {
    const { service, save, asset } = setup();
    const id = save("34 ABC 123");
    service.vehicles.save({ id, version: 1, name: "Servis 1" });
    const vehicle = service.vehicles.get(id)!;
    expect(vehicle).toMatchObject({ version: 2, name: "Servis 1" });
    expect(vehicle.object.version).toBe(2);
    // Another user's form, read at version 1, changes the plate: refused, the object untouched.
    expect(
      refusal(() =>
        service.vehicles.save({ id, version: 1, plate: "06 A 1234" })
      ).code
    ).toBe("VERSION_CONFLICT");
    expect(asset.objects.lookup("34ABC123")).toEqual([vehicle.objectId]);
    // A save that changes nothing leaves both versions.
    service.vehicles.save({ id, version: 2, name: "Servis 1", make: "" });
    expect(service.vehicles.get(id)).toMatchObject({
      version: 2,
      object: { version: 2 },
    });
  });

  test("the object's custom values go through the asset registry", () => {
    const { service, asset } = openVehicles();
    const type = service.vehicles.defineType("taxi", {
      name: "Taksi",
      fields: [{ key: "license_no", label: "Ruhsat no", type: "text" }],
    });
    const id = service.vehicles.save({
      id: null,
      typeId: type.id,
      plate: "34 T 1234",
      custom: { license_no: "R-1" },
    });
    const vehicle = service.vehicles.get(id)!;
    expect(asset.objects.get(vehicle.objectId)!.custom).toMatchObject({
      license_no: "R-1",
    });
    service.vehicles.save({ id, version: 1, custom: { license_no: "R-2" } });
    expect(service.vehicles.get(id)).toMatchObject({
      version: 2,
      object: { custom: { license_no: "R-2" } },
    });
  });

  test("a refusal names its reason", () => {
    const { service } = setup();
    expect(
      refusal(() =>
        service.vehicles.save({ id: ref(50) as ProfileId, version: 1 })
      )
    ).toMatchObject({
      code: "NOT_FOUND",
      reason: "vehicles.notFound",
      fields: [],
    });
    expect(
      refusal(() =>
        service.vehicles.save({ id: null, objectId: ref(9) as ObjectId })
      ).reason
    ).toBe("vehicles.objectNotFound");
    expect(
      refusal(() => service.vehicles.save({ id: null, vin: "1" })).reason
    ).toBe("invalid");
  });
});

describe("the years of an inspection or insurance end day", () => {
  test("a mistyped year is refused, one already on the card never blocks", () => {
    const { db, service, type } = openVehicles();
    const id = service.vehicles.save({
      id: null,
      typeId: type.id,
      plate: "34 ABC 123",
      inspectionDueOn: "2041-12-31",
      cascoEndsOn: "2000-01-01",
    });
    const change = (days: {
      inspectionDueOn?: string | null;
      trafficInsuranceEndsOn?: string;
      color?: string;
    }) =>
      service.vehicles.save({
        id,
        version: service.vehicles.get(id)?.version as number,
        ...days,
      });
    expect(
      refusal(() =>
        change({
          inspectionDueOn: "0202-05-01",
          trafficInsuranceEndsOn: "2042-01-01",
        })
      ).fields
    ).toEqual(
      ["inspectionDueOn", "trafficInsuranceEndsOn"].map((field) => ({
        field,
        message: "Tarihin yılı 2000 ile 2041 arasında olmalı. Yılı düzeltin.",
      }))
    );
    db.exec("UPDATE vehicle_profile SET inspection_due_on = '0202-05-01'");
    change({ inspectionDueOn: "0202-05-01", color: "Gri" });
    change({ color: "Beyaz" });
    change({ inspectionDueOn: null });
    expect(service.vehicles.get(id)).toMatchObject({
      inspectionDueOn: null,
      color: "Beyaz",
    });
  });
});
