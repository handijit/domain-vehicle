import type { ObjectId } from "@handijitcom/domain-asset";
import { describe, expect, test } from "vitest";

import { damageSketchSvg } from "../../lib/index";
import type {
  DamageMarkId,
  DamageMarkInput,
  DamageMoment,
  Ref,
} from "../../lib/index";
import type { VehicleServiceOptions } from "../../lib/sqlite";
import { openVehicles, ref, refusal } from "../support/db";

const OUT: DamageMoment = {
  source: { type: "trip.handover", id: ref(1) },
  at: "2026-11-10T07:00:00.000Z",
};
const IN: DamageMoment = {
  source: { type: "trip.handover", id: ref(2) },
  at: "2026-11-15T07:00:00.000Z",
};

const open = (options: Partial<Omit<VehicleServiceOptions, "asset">> = {}) => {
  const { service, type, asset, db } = openVehicles(options);
  const card = service.vehicles.save({
    id: null,
    typeId: type.id,
    plate: "34 ABC 123",
    bodyType: "suv",
  });
  const { objectId } = service.vehicles.get(card)!;
  const at = (moment: DamageMoment, object: ObjectId = objectId) => ({
    objectId: object,
    source: moment.source,
    foundAt: moment.at,
  });
  const version = (id: DamageMarkId): number => service.damage.get(id)!.version;
  return { ...service, asset, db, card, objectId, at, version };
};

const scratch = (rest: Partial<DamageMarkInput> = {}): DamageMarkInput => ({
  id: null,
  partCode: "left_front_door",
  kind: "scratched",
  point: { view: "left", x: 400, y: 500 },
  ...rest,
});

describe("delivery and return", () => {
  test("the return's new damages against the delivery's, two of them on one spot", () => {
    const { damage, at, objectId } = open();
    const [old] = damage.record({ ...at(OUT), marks: [scratch()] });
    const ids = damage.record({
      ...at(IN),
      marks: [scratch({ kind: "dented", size: "large" }), scratch()],
    });
    const seen = damage.compare(objectId, OUT, IN);
    expect(seen.kept.map(({ id }) => id)).toEqual([old]);
    expect(seen.added.map(({ id }) => id)).toEqual(ids);
    expect(seen.closed).toEqual([]);
    expect(damage.get(ids[0]!)).toMatchObject({
      objectId,
      source: IN.source,
      partCode: "left_front_door",
      kind: "dented",
      size: "large",
      thicknessUm: null,
      point: { view: "left", x: 400, y: 500 },
      note: "",
      foundAt: IN.at,
      closedAt: null,
      closedBy: null,
    });
  });

  test("a mark taken off during the return goes; the delivery's stays and cannot go from there", () => {
    const { damage, at, objectId, version } = open();
    const [old] = damage.record({ ...at(OUT), marks: [scratch()] });
    const [wrong] = damage.record({ ...at(IN), marks: [scratch()] });
    expect(
      damage.record({
        ...at(IN),
        marks: [],
        removed: [{ id: wrong!, version: 1 }],
      })
    ).toEqual([]);
    expect(damage.get(wrong!)).toBeNull();
    for (const attempt of [
      () => damage.remove(IN.source, old!, version(old!)),
      () => damage.save(at(IN), scratch({ id: old!, version: 1 })),
    ])
      expect(refusal(attempt)).toMatchObject({
        code: "BLOCKED",
        reason: "damage.otherSource",
      });
    expect(damage.compare(objectId, OUT, IN).kept.map(({ id }) => id)).toEqual([
      old,
    ]);
  });

  test("a step is written whole or not at all", () => {
    const { damage, at, objectId } = open();
    const [kept] = damage.record({ ...at(IN), marks: [scratch()] });
    const refused = refusal(() =>
      damage.record({
        ...at(IN),
        removed: [{ id: kept!, version: 1 }],
        marks: [scratch(), scratch({ size: "huge" as never })],
      })
    );
    expect(refused.fields.map(({ field }) => field)).toEqual(["marks.1.size"]);
    // A refusal found while writing takes the earlier writes back.
    expect(
      refusal(() =>
        damage.record({
          ...at(IN),
          removed: [{ id: kept!, version: 1 }],
          marks: [scratch(), scratch({ id: kept!, version: 1 })],
        })
      ).reason
    ).toBe("damage.notFound");
    expect(damage.list({ objectId }).map(({ id }) => id)).toEqual([kept]);
  });

  test("both looks in the same minute, and a mark written later than its record's hour", () => {
    const { damage, at, objectId } = open();
    const [old] = damage.record({ ...at(OUT), marks: [scratch()] });
    const late = damage.save(
      { objectId, source: OUT.source },
      scratch({ partCode: "hood", point: null })
    );
    const same = { source: IN.source, at: OUT.at };
    const [fresh] = damage.record({ ...at(same), marks: [scratch()] });
    const seen = damage.compare(objectId, OUT, same);
    expect(seen.added.map(({ id }) => id)).toEqual([fresh]);
    expect(damage.list({ objectId, asOf: OUT }).map(({ id }) => id)).toEqual([
      old,
      fresh,
      late,
    ]);
  });

  test("a found damage of another vehicle is not this one's", () => {
    const { damage, vehicles, at } = open();
    const other = vehicles.save({
      id: null,
      typeId: vehicles.list().rows[0]!.typeId,
      plate: "06 A 1234",
    });
    const { objectId: otherObject, bodyType } = vehicles.get(other)!;
    expect(bodyType).toBeNull();
    damage.record({ ...at(OUT), marks: [scratch()] });
    expect(damage.list({ objectId: otherObject })).toEqual([]);
  });
});

describe("repair", () => {
  test("closes the damage from now on; the records before still have it", () => {
    const { damage, at, objectId, version } = open();
    const [id] = damage.record({ ...at(OUT), marks: [scratch()] });
    damage.repair(id!, version(id!), " Boyacıda düzeltildi ");
    expect(damage.get(id!)).toMatchObject({
      closedBy: "repair",
      closeNote: "Boyacıda düzeltildi",
    });
    expect(damage.list({ objectId })).toEqual([]);
    expect(damage.list({ objectId, withClosed: true })).toHaveLength(1);
    expect(damage.list({ objectId, asOf: OUT })).toHaveLength(1);
    const seen = damage.compare(objectId, OUT, IN);
    expect([seen.kept.length, seen.added.length, seen.closed.length]).toEqual([
      0, 0, 1,
    ]);
    // A new scratch on the repaired spot is a new damage.
    const [again] = damage.record({ ...at(IN), marks: [scratch()] });
    expect(
      damage.compare(objectId, OUT, IN).added.map((mark) => mark.id)
    ).toEqual([again]);
    for (const attempt of [
      () => damage.repair(id!, version(id!)),
      () => damage.save(at(OUT), scratch({ id: id!, version: version(id!) })),
      () => damage.remove(OUT.source, id!, version(id!)),
    ])
      expect(refusal(attempt)).toMatchObject({
        code: "WRONG_STATUS",
        reason: "damage.alreadyClosed",
      });
    damage.reopen(id!, version(id!));
    expect(damage.get(id!)).toMatchObject({ closedAt: null, closeNote: "" });
    expect(refusal(() => damage.reopen(id!, version(id!))).reason).toBe(
      "damage.notRepaired"
    );
  });

  test("of a damage dated ahead of the clock is not before it was found", () => {
    const { damage, at } = open();
    const [id] = damage.record({ ...at(IN), marks: [scratch()] });
    damage.repair(id!, 1);
    expect(damage.get(id!)!.closedAt).toBe(IN.at);
  });
});

describe("a final record", () => {
  test("its marks do not change; the printed drawing and what the vehicle had stay", () => {
    const final = new Set<string>();
    const { damage, at, objectId, version } = open({
      isDamageFinal: (source: Ref) => final.has(source.id),
    });
    const [id] = damage.record({ ...at(OUT), marks: [scratch()] });
    const sheet = () =>
      damageSketchSvg("suv", damage.list({ objectId, asOf: OUT }));
    const printed = sheet();
    final.add(OUT.source.id);
    for (const attempt of [
      () => damage.save(at(OUT), scratch()),
      () => damage.save(at(OUT), scratch({ id: id!, version: 1 })),
      () => damage.record({ ...at(OUT), marks: [] }),
      () => damage.remove(OUT.source, id!, 1),
    ])
      expect(refusal(attempt)).toMatchObject({
        code: "BLOCKED",
        reason: "damage.sourceFinal",
      });
    damage.record({ ...at(IN), marks: [scratch({ partCode: "hood" })] });
    damage.repair(id!, version(id!));
    expect(sheet()).toBe(printed);
  });
});

describe("paint states", () => {
  const paint = (
    kind: "original" | "painted" | "replaced",
    rest: Partial<DamageMarkInput> = {}
  ): DamageMarkInput => ({ id: null, partCode: "hood", kind, ...rest });

  test("a panel has one: a later one takes its place, and gives it back when it goes", () => {
    const { damage, at, objectId, version } = open();
    const [first] = damage.record({
      ...at(OUT),
      marks: [paint("original", { thicknessUm: 110 }), scratch()],
    });
    const second = damage.save(at(IN), paint("painted", { thicknessUm: 240 }));
    expect(damage.get(first!)).toMatchObject({
      closedBy: "later_state",
      closedAt: IN.at,
      thicknessUm: 110,
    });
    expect(damage.list({ objectId, asOf: OUT }).map((m) => m.kind)).toEqual([
      "original",
      "scratched",
    ]);
    expect(refusal(() => damage.reopen(first!, version(first!))).reason).toBe(
      "damage.notRepaired"
    );
    // Moved to another panel, the first one's state is back; moved again, closed again.
    damage.save(
      at(IN),
      paint("painted", { id: second, version: 1, partCode: "roof" })
    );
    expect(damage.get(first!)!.closedAt).toBeNull();
    damage.save(at(IN), paint("replaced", { id: second, version: 2 }));
    expect(damage.get(first!)!.closedBy).toBe("later_state");
    damage.remove(IN.source, second, 3);
    expect(damage.get(first!)).toMatchObject({
      closedAt: null,
      closedBy: null,
    });
  });

  test("two on one panel of one record are refused", () => {
    const { damage, at } = open();
    expect(
      refusal(() =>
        damage.record({
          ...at(OUT),
          marks: [paint("original"), paint("painted")],
        })
      ).fields.map(({ field }) => field)
    ).toEqual(["partCode"]);
  });

  test("an older record written late, and a repair taken back over a newer state", () => {
    const { damage, at, version } = open();
    const newer = damage.save(at(IN), paint("painted"));
    damage.save(at(OUT), paint("original"));
    expect(damage.get(newer)!.closedAt).toBe(IN.at);
    const { damage: other, at: when } = open();
    const old = other.save(when(OUT), paint("painted"));
    other.repair(old, 1);
    other.save(when(IN), paint("replaced"));
    expect(
      refusal(() => other.reopen(old, 2)).fields.map(({ field }) => field)
    ).toEqual(["partCode"]);
    expect(version(newer)).toBe(2);
  });
});

describe("refusals", () => {
  test("a missing mark, vehicle, version or record", () => {
    const { damage, at, objectId } = open();
    const none = ref(99) as DamageMarkId;
    expect(damage.get(none)).toBeNull();
    expect(refusal(() => damage.repair(none, 1))).toMatchObject({
      code: "NOT_FOUND",
      reason: "damage.notFound",
    });
    expect(
      refusal(() => damage.save(at(OUT, ref(98) as ObjectId), scratch()))
    ).toMatchObject({ code: "NOT_FOUND", reason: "damage.objectNotFound" });
    const id = damage.save(at(OUT), scratch());
    expect(refusal(() => damage.save(at(OUT), scratch({ id }))).reason).toBe(
      "common.versionRequired"
    );
    expect(
      refusal(() => damage.save(at(OUT), scratch({ id, version: 7 }))).code
    ).toBe("VERSION_CONFLICT");
    for (const source of [
      { type: "handover", id: ref(1) },
      { type: "trip.handover", id: "1" },
    ])
      expect(
        refusal(() => damage.save({ objectId, source }, scratch())).fields
      ).toMatchObject([{ field: "source" }]);
    expect(
      refusal(() =>
        damage.save({ objectId, source: OUT.source, foundAt: "dün" }, scratch())
      ).fields
    ).toMatchObject([{ field: "foundAt" }]);
    expect(
      refusal(() => damage.repair(id, 1, "x".repeat(501))).fields
    ).toMatchObject([{ field: "note" }]);
  });

  test("a change without a time keeps the one it was found at", () => {
    const { damage, at, objectId } = open();
    const id = damage.save(at(OUT), scratch());
    damage.save(
      { objectId, source: OUT.source },
      scratch({ id, version: 1, note: "Kapı kolunun altında" })
    );
    expect(damage.get(id)).toMatchObject({
      foundAt: OUT.at,
      note: "Kapı kolunun altında",
    });
  });
});

describe("the card's body type", () => {
  test("is kept when left out, cleared by null and checked", () => {
    const { vehicles, card } = open();
    vehicles.save({ id: card, version: 1, color: "Beyaz" });
    expect(vehicles.get(card)!.bodyType).toBe("suv");
    expect(
      refusal(() =>
        vehicles.save({ id: card, version: 2, bodyType: "boat" as never })
      ).fields
    ).toMatchObject([{ field: "bodyType" }]);
    vehicles.save({ id: card, version: 2, bodyType: null });
    expect(vehicles.get(card)!.bodyType).toBeNull();
  });
});
