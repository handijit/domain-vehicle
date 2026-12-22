import { describe, expect, test } from "vitest";

import {
  checkDamage,
  DAMAGE_PARTS,
  DAMAGE_KINDS,
  damageRows,
  damageSketchImage,
  damageSketchSvg,
  MARK_KINDS,
  MARKER_RADIUS,
  mergeVehicleTexts,
  partName,
  pointOn,
  SKETCH_VIEWS,
  sketchLayout,
  thicknessText,
  VEHICLE_BODIES,
  VEHICLE_PARTS,
  VEHICLE_TEXTS,
} from "../../lib/index";
import type { SketchMark, VehicleBody } from "../../lib/index";

const mark = (
  partCode: SketchMark["partCode"],
  kind: SketchMark["kind"] = "scratched",
  rest: Partial<SketchMark> = {}
): SketchMark => ({
  partCode,
  kind,
  size: null,
  thicknessUm: null,
  point: null,
  note: "",
  ...rest,
});

const markersOf = (body: VehicleBody | null, marks: SketchMark[]) =>
  sketchLayout(body, marks).views.flatMap(({ view, markers }) =>
    markers.map((marker) => ({ view, ...marker }))
  );

const LIST_ONLY = ["interior", "underbody"];

describe("drawings", () => {
  test.each(VEHICLE_BODIES)("%s shows every part inside its views", (body) => {
    const { views } = sketchLayout(body, []);
    expect(views.map(({ view }) => view)).toEqual([...SKETCH_VIEWS]);
    const drawn = new Set(
      views.flatMap(({ shapes }) => shapes.map(({ part }) => part))
    );
    for (const part of DAMAGE_PARTS)
      expect([part, drawn.has(part)]).toEqual([
        part,
        !LIST_ONLY.includes(part),
      ]);
    for (const { view, width, height, shapes } of views) {
      // The paths are the list keys on the screen, and a part has one shape a view.
      expect(new Set(shapes.map(({ path }) => path)).size).toBe(shapes.length);
      const parts = shapes.flatMap(({ part }) => (part === null ? [] : [part]));
      expect(new Set(parts).size).toBe(parts.length);
      for (const { box, at } of shapes) {
        const [x, y, w, h] = box;
        expect(x, view).toBeGreaterThanOrEqual(0);
        expect(y, view).toBeGreaterThanOrEqual(0);
        expect(x + w, view).toBeLessThanOrEqual(width);
        expect(y + h, view).toBeLessThanOrEqual(height);
        expect(at[0] >= x && at[0] <= x + w, view).toBe(true);
        expect(at[1] >= y && at[1] <= y + h, view).toBe(true);
      }
    }
  });

  test("the right side is the left one in a mirror", () => {
    const [left, right] = sketchLayout("sedan", []).views;
    const door = (view: typeof left, part: string) =>
      view!.shapes.find((shape) => shape.part === part)!;
    const a = door(left, "left_front_door");
    const b = door(right, "right_front_door");
    expect(b.box[0] + b.box[2]).toBeCloseTo(left!.width - a.box[0]);
    // The front is on the left of the left side and on the right of the right side.
    expect(a.box[0]).toBeLessThan(door(left, "left_rear_door").box[0]);
    expect(b.box[0]).toBeGreaterThan(door(right, "right_rear_door").box[0]);
  });

  test("facing the vehicle its right side is on the left; from behind left is left", () => {
    const views = new Map(
      sketchLayout("sedan", []).views.map((view) => [view.view, view.shapes])
    );
    const x = (view: "front" | "rear" | "top", part: string, axis = 0) =>
      views.get(view)!.find((shape) => shape.part === part)!.at[axis]!;
    expect(x("front", "right_headlight")).toBeLessThan(
      x("front", "left_headlight")
    );
    expect(x("rear", "left_taillight")).toBeLessThan(
      x("rear", "right_taillight")
    );
    // Seen from above with the front on the left, the right side is up.
    expect(x("top", "right_mirror", 1)).toBeLessThan(
      x("top", "left_mirror", 1)
    );
  });
});

describe("layout", () => {
  test("two damages on one spot keep their numbers apart", () => {
    const point = { view: "left", x: 500, y: 500 } as const;
    const markers = markersOf("sedan", [
      mark("left_front_door", "scratched", { point }),
      mark("left_front_door", "dented", { point, isNew: true }),
      mark("left_front_door", "cracked", { point }),
    ]);
    expect(markers.map(({ number, isNew }) => [number, isNew])).toEqual([
      [1, false],
      [2, true],
      [3, false],
    ]);
    expect(new Set(markers.map(({ spot }) => spot.join())).size).toBe(1);
    for (const a of markers)
      for (const b of markers)
        if (a !== b)
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(
            2 * MARKER_RADIUS
          );
  });

  test("numbers stay inside the view, and share a spot only when no place is left", () => {
    const point = { view: "left", x: 0, y: 1000 } as const;
    const many = Array.from({ length: 40 }, () =>
      mark("front_bumper", "scratched", { point })
    );
    const markers = markersOf(null, many);
    expect(markers).toHaveLength(40);
    for (const { x, y } of markers) {
      expect(x).toBeGreaterThan(MARKER_RADIUS);
      expect(y).toBeGreaterThan(MARKER_RADIUS);
      expect(y).toBeLessThan(170 - MARKER_RADIUS);
    }
  });

  test("a press gives the spot on the part, and the spot is drawn where it was pressed", () => {
    const point = pointOn("suv", "right", "right_rear_door", 170, 100);
    expect(point?.view).toBe("right");
    const [drawn] = markersOf("suv", [
      mark("right_rear_door", "dented", { point }),
    ]);
    expect(drawn!.view).toBe("right");
    expect(drawn!.spot[0]).toBeCloseTo(170, 0);
    expect(drawn!.spot[1]).toBeCloseTo(100, 0);
    // Outside the part, the nearest edge; a part the view does not show has no spot.
    expect(pointOn(null, "left", "left_front_door", -5, 900)).toEqual({
      view: "left",
      x: 0,
      y: 1000,
    });
    expect(pointOn(null, "left", "interior", 1, 1)).toBeNull();
  });

  test("a corrected body type keeps the mark on its part", () => {
    const marks = [
      mark("left_rear_door", "dented", {
        point: { view: "left", x: 1000, y: 1000 },
      }),
      // A sedan's boot lid is on the top view, a van's tailgate only behind.
      mark("trunk_lid", "dented", { point: { view: "top", x: 500, y: 500 } }),
    ];
    expect(markersOf("sedan", marks).map(({ view }) => view)).toEqual([
      "left",
      "top",
    ]);
    const van = markersOf("van", marks);
    expect(van.map(({ view }) => view)).toEqual(["left", "rear"]);
    const door = sketchLayout("van", []).views[0]!.shapes.find(
      ({ part }) => part === "left_rear_door"
    )!;
    expect(van[0]!.spot[0]).toBeCloseTo(door.box[0] + door.box[2]);
  });

  test("a part no view shows is numbered and told apart", () => {
    const layout = sketchLayout("sedan", [
      mark("interior"),
      mark("hood"),
      mark("underbody"),
    ]);
    expect(layout.numbers).toEqual([1, 2, 3]);
    expect(layout.unplaced).toEqual([1, 3]);
  });

  test("a paint state is a letter on one view and a tint on every view", () => {
    const layout = sketchLayout("sedan", [
      mark("hood", "original"),
      mark("hood", "painted", { thicknessUm: 240, isNew: true }),
      mark("hood", "scratched"),
    ]);
    expect(layout.numbers).toEqual([null, null, 1]);
    const paints = layout.views.flatMap(({ view, paints: own }) =>
      own.map((paint) => ({ view, ...paint }))
    );
    expect(paints.map(({ view, kind }) => [view, kind])).toEqual([
      ["front", "painted"],
      ["top", "painted"],
    ]);
    expect(paints.map(({ letterAt }) => letterAt !== null)).toEqual([
      false,
      true,
    ]);
    // The number makes room for the letter.
    const top = layout.views.find(({ view }) => view === "top")!;
    expect(top.markers[0]!.x).not.toBe(top.markers[0]!.spot[0]);
  });
});

describe("words and paper", () => {
  test("rows carry the drawing's numbers and letters", () => {
    expect(
      damageRows("van", [
        mark("trunk_lid", "dented", { size: "medium", note: "Sürtme" }),
        mark("hood", "replaced", { thicknessUm: 1250 }),
        mark("left_mirror", "missing", { isNew: true }),
      ])
    ).toEqual([
      {
        sign: "1",
        part: "Arka kapı",
        kind: "Ezik",
        size: "2–10 cm",
        note: "Sürtme",
        state: "Önceki",
        isNew: false,
      },
      {
        sign: "D",
        part: "Motor kaputu",
        kind: "Değişen",
        size: "1.250 µm",
        note: "",
        state: "Önceki",
        isNew: false,
      },
      {
        sign: "2",
        part: "Sol ayna",
        kind: "Eksik",
        size: "",
        note: "",
        state: "Yeni",
        isNew: true,
      },
    ]);
    expect(partName("trunk_lid")).toBe("Bagaj kapağı");
    expect(partName("trunk_lid", "pickup")).toBe("Kasa kapağı");
    expect(partName("hood", "pickup")).toBe("Motor kaputu");
    expect(thicknessText(90)).toBe("90 µm");
  });

  test("every part, kind and body has a word", () => {
    for (const part of DAMAGE_PARTS)
      expect(VEHICLE_TEXTS.damage.parts[part]).toBeTruthy();
    for (const kind of MARK_KINDS)
      expect(VEHICLE_TEXTS.damage.kinds[kind]).toBeTruthy();
    for (const body of VEHICLE_BODIES)
      expect(VEHICLE_TEXTS.damage.bodies[body]).toBeTruthy();
  });

  test("the sheet is black, white and one grey: new and known differ by fill", () => {
    const point = { view: "top", x: 500, y: 500 } as const;
    const svg = damageSketchSvg("sedan", [
      mark("hood", "scratched", { point }),
      mark("hood", "dented", { point, isNew: true }),
      mark("roof", "original"),
      mark("trunk_lid", "painted", { thicknessUm: 180 }),
    ]);
    const colours = new Set(
      [...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(([, value]) => value)
    );
    expect([...colours].sort()).toEqual(["#000", "#e4e4e4", "#fff", "none"]);
    expect(svg).toMatch(/r="12" fill="#fff"/);
    expect(svg).toMatch(/r="12" fill="#000"/);
    for (const word of [
      "Yeni hasar",
      "Önceden var olan hasar",
      "Orijinal",
      "Boyalı",
      ">180<",
    ])
      expect(svg).toContain(word);
    expect(svg).not.toContain("Değişen");
    // The line to a moved number never crosses a number.
    expect(svg.indexOf('r="2.5"')).toBeLessThan(svg.indexOf('r="12"'));
  });

  test("a blank form has no legend; a known-only sheet names only that", () => {
    expect(damageSketchSvg(null, [])).toContain('viewBox="0 0 860 384"');
    const known = damageSketchSvg(null, [mark("hood")]);
    expect(known).toContain("Önceden var olan hasar");
    expect(known).not.toContain("Yeni hasar");
  });

  test("a program's words are escaped, and the image is what a template takes", () => {
    const texts = mergeVehicleTexts({
      damage: { views: { left: 'Sol <"&"> ş' } },
    });
    expect(damageSketchSvg("sedan", [], texts)).toContain(
      "Sol &lt;&quot;&amp;&quot;&gt; ş"
    );
    const image = damageSketchImage("sedan", [], texts);
    // The one shape an image value may have in @handijitcom/doc-template.
    expect(image).toMatch(/^data:image\/svg\+xml;base64,[A-Za-z0-9+/]+={0,2}$/);
    expect(
      Buffer.from(image.slice(image.indexOf(",") + 1), "base64").toString()
    ).toBe(damageSketchSvg("sedan", [], texts));
    expect(damageSketchImage(null, [])).toMatch(/^data:/);
  });
});

describe("check", () => {
  const fieldsOf = (input: object): string[] =>
    checkDamage(input as Parameters<typeof checkDamage>[0]).issues.map(
      ({ field }) => field
    );

  test("a damage and a paint state keep only what says something there", () => {
    const point = { view: "top", x: 0, y: 1000 } as const;
    expect(
      checkDamage({
        partCode: "hood",
        kind: "dented",
        size: "small",
        thicknessUm: 90,
        point,
        note: "  taş izi ",
      })
    ).toEqual({
      item: {
        partCode: "hood",
        kind: "dented",
        size: "small",
        thicknessUm: null,
        point,
        note: "taş izi",
      },
      issues: [],
    });
    expect(
      checkDamage({
        partCode: "hood",
        kind: "painted",
        size: "small",
        thicknessUm: 2000,
        point,
      }).item
    ).toMatchObject({ size: null, thicknessUm: 2000, point: null });
  });

  test("names every field to correct", () => {
    expect(fieldsOf({ partCode: null, kind: null })).toEqual([
      "partCode",
      "kind",
    ]);
    expect(fieldsOf({ partCode: "windscreen", kind: "painted" })).toEqual([
      "kind",
    ]);
    expect(
      fieldsOf({
        partCode: "hood",
        kind: "dented",
        size: "huge",
        note: "x".repeat(501),
        point: { view: "top", x: 0.5, y: 0 },
      })
    ).toEqual(["size", "point", "note"]);
    for (const point of [
      { view: "under", x: 1, y: 1 },
      { view: "top", x: 1, y: 1001 },
      { view: "top", x: -1, y: 1 },
    ])
      expect(fieldsOf({ partCode: "hood", kind: "dented", point })).toEqual([
        "point",
      ]);
    for (const thicknessUm of [2001, Number.NaN])
      expect(
        fieldsOf({ partCode: "hood", kind: "painted", thicknessUm })
      ).toEqual(["thicknessUm"]);
  });

  test("paint is for the thirteen body panels", () => {
    expect(VEHICLE_PARTS).toHaveLength(13);
    for (const partCode of DAMAGE_PARTS) {
      expect(fieldsOf({ partCode, kind: DAMAGE_KINDS[0] })).toEqual([]);
      expect(fieldsOf({ partCode, kind: "original" })).toEqual(
        (VEHICLE_PARTS as readonly string[]).includes(partCode) ? [] : ["kind"]
      );
    }
  });
});
