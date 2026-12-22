// The drawings are built from rounded polygons and circles written as absolute M, L, Q, C and Z
// commands only, so every number of a path is one of a pair: its box and its mirror image follow
// from the numbers alone.

/** A corner: x, y and how far it is rounded. */
type Corner = readonly [x: number, y: number, radius?: number];

/** x, y, width, height. */
type Box = readonly [number, number, number, number];

const fixed = (value: number): number => Math.round(value * 10) / 10;

/** A closed polygon with its corners rounded. */
const polygon = (corners: readonly Corner[]): string => {
  const steps = corners.map(([x, y, radius = 3], index) => {
    const towards = (other: Corner): string => {
      const length = Math.hypot(other[0] - x, other[1] - y);
      const share = Math.min(radius, length / 2) / length;
      return `${fixed(x + (other[0] - x) * share)} ${fixed(y + (other[1] - y) * share)}`;
    };
    const before = corners.at(index - 1) as Corner;
    const after = corners[(index + 1) % corners.length] as Corner;
    return `${index === 0 ? "M" : "L"}${towards(before)} Q${fixed(x)} ${fixed(y)} ${towards(after)}`;
  });
  return `${steps.join(" ")} Z`;
};

/** A straight line through points, open. */
const polyline = (points: readonly Corner[]): string =>
  points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`)
    .join(" ");

// How far a cubic's control points stand from its ends to draw a quarter circle.
const QUARTER = 0.5523;

/** A circle. */
const circle = (cx: number, cy: number, r: number): string => {
  const k = r * QUARTER;
  const at = (x: number, y: number): string =>
    `${fixed(cx + x)} ${fixed(cy + y)}`;
  return [
    `M${at(-r, 0)}`,
    `C${at(-r, -k)} ${at(-k, -r)} ${at(0, -r)}`,
    `C${at(k, -r)} ${at(r, -k)} ${at(r, 0)}`,
    `C${at(r, k)} ${at(k, r)} ${at(0, r)}`,
    `C${at(-k, r)} ${at(-r, k)} ${at(-r, 0)}`,
    "Z",
  ].join(" ");
};

/** A wheel arch: the upper half of a circle, its two ends down at `bottom`, open. */
const arch = (cx: number, cy: number, r: number, bottom: number): string => {
  const k = r * QUARTER;
  return [
    `M${fixed(cx - r)} ${bottom}`,
    `L${fixed(cx - r)} ${cy}`,
    `C${fixed(cx - r)} ${fixed(cy - k)} ${fixed(cx - k)} ${fixed(cy - r)} ${cx} ${fixed(cy - r)}`,
    `C${fixed(cx + k)} ${fixed(cy - r)} ${fixed(cx + r)} ${fixed(cy - k)} ${fixed(cx + r)} ${cy}`,
    `L${fixed(cx + r)} ${bottom}`,
  ].join(" ");
};

const PAIR = /(-?[\d.]+) (-?[\d.]+)/g;

/** The box around a path's points. */
const boxOf = (path: string): Box => {
  const pairs = [...path.matchAll(PAIR)];
  const xs = pairs.map((pair) => Number(pair[1]));
  const ys = pairs.map((pair) => Number(pair[2]));
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return [
    left,
    top,
    fixed(Math.max(...xs) - left),
    fixed(Math.max(...ys) - top),
  ];
};

/** The path seen in a mirror: left and right change places in a view `width` wide. */
const mirrored = (path: string, width: number): string =>
  path.replace(
    PAIR,
    (_, x: string, y: string) => `${fixed(width - Number(x))} ${y}`
  );

export { arch, boxOf, circle, mirrored, polygon, polyline };
export type { Box, Corner };
