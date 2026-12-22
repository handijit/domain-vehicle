import type {
  DamagePartCode,
  DamagePoint,
  MarkKind,
  SketchMark,
  SketchView,
  VehicleBody,
} from "../../types/damage";
import { DAMAGE_LIMITS, DEFAULT_BODY, PAINT_KINDS } from "./constants";
import { sketchDrawing } from "./drawing";
import type { SketchShape, SketchViewDrawing } from "./drawing";

// One layout for the screen and the paper: which number a mark has, where it stands when several
// share a spot, and which panels carry a paint state. The drawings stay in the background.

/** A mark's radius, in the drawing's units. */
const MARKER_RADIUS = 12;

/** A numbered mark on a view. */
type SketchMarker = {
  /** The number it has in the list. */
  readonly number: number;
  /** Where the number stands: moved aside when another mark is already there. */
  readonly x: number;
  readonly y: number;
  /** The spot itself; a line leads to it from a number moved aside. */
  readonly spot: readonly [number, number];
  readonly isNew: boolean;
};

/** True when a number stands beside its spot, so a line has to lead there. */
const isMoved = ({
  x,
  y,
  spot,
}: Pick<SketchMarker, "x" | "y" | "spot">): boolean =>
  Math.hypot(x - spot[0], y - spot[1]) > 1;

/** A panel's paint state on a view: its shapes are tinted, its letter stands on one of them. */
type SketchPaint = {
  readonly part: DamagePartCode;
  readonly kind: MarkKind;
  readonly thicknessUm: number | null;
  readonly isNew: boolean;
  /** Where the letter stands; null on a view that only tints the panel. */
  readonly letterAt: readonly [number, number] | null;
};

/** A view ready to draw. */
type SketchViewLayout = SketchViewDrawing & {
  readonly paints: readonly SketchPaint[];
  readonly markers: readonly SketchMarker[];
};

/** The drawing with its marks. */
type SketchLayout = {
  readonly views: readonly SketchViewLayout[];
  /** Each mark's number, in the order given; null for a paint state, which has a letter. */
  readonly numbers: readonly (number | null)[];
  /** The numbers of the marks no view shows (the interior, the underbody). */
  readonly unplaced: readonly number[];
};

/** True for a paint state of a whole panel, false for a damage. */
const isPaintKind = (kind: MarkKind): boolean =>
  (PAINT_KINDS as readonly string[]).includes(kind);

// Where a mark without a point is drawn: the view that shows its part best.
const BEST_VIEWS: readonly SketchView[] = [
  "top",
  "front",
  "rear",
  "left",
  "right",
];

type Place = { readonly view: SketchView; readonly shape: SketchShape };

const placeOf = (
  views: readonly SketchViewDrawing[],
  part: DamagePartCode,
  view: SketchView
): Place | undefined => {
  const found = (
    views.find((candidate) => candidate.view === view) as SketchViewDrawing
  ).shapes.find((shape) => shape.part === part);
  return found === undefined ? undefined : { view, shape: found };
};

const bestPlace = (
  views: readonly SketchViewDrawing[],
  part: DamagePartCode
): Place | undefined => {
  for (const view of BEST_VIEWS) {
    const place = placeOf(views, part, view);
    if (place !== undefined) return place;
  }
  return undefined;
};

/** Where a mark points: its own spot, or its part's middle on the view that shows it best. */
const spotOf = (
  views: readonly SketchViewDrawing[],
  part: DamagePartCode,
  point: DamagePoint | null
): { view: SketchView; spot: readonly [number, number] } | undefined => {
  const own = point === null ? undefined : placeOf(views, part, point.view);
  if (point !== null && own !== undefined) {
    const [x, y, width, height] = own.shape.box;
    return {
      view: own.view,
      spot: [
        x + (width * point.x) / DAMAGE_LIMITS.point,
        y + (height * point.y) / DAMAGE_LIMITS.point,
      ],
    };
  }
  const best = bestPlace(views, part);
  return best === undefined
    ? undefined
    : { view: best.view, spot: best.shape.at };
};

/** The point a press at `x`, `y` of a view marks on a part, in thousandths of the part. */
const pointOn = (
  body: VehicleBody | null,
  view: SketchView,
  part: DamagePartCode,
  x: number,
  y: number
): DamagePoint | null => {
  const place = placeOf(sketchDrawing(body ?? DEFAULT_BODY), part, view);
  if (place === undefined) return null;
  const [left, top, width, height] = place.shape.box;
  const share = (value: number, size: number): number =>
    Math.round(Math.min(Math.max(value / size, 0), 1) * DAMAGE_LIMITS.point);
  return { view, x: share(x - left, width), y: share(y - top, height) };
};

/** The places a number may move to, nearest first: rings of eight around the spot. */
const NEARBY: readonly (readonly [number, number])[] = [
  [0, 0],
  ...[1, 2, 3].flatMap((ring) =>
    Array.from({ length: 8 }, (_, step): readonly [number, number] => {
      const angle = (step * Math.PI) / 4;
      const away = ring * (2 * MARKER_RADIUS + 2);
      return [Math.cos(angle) * away, Math.sin(angle) * away];
    })
  ),
];

/** The nearest free place for a number inside the view; the spot itself when all are taken. */
const freePlace = (
  spot: readonly [number, number],
  taken: readonly (readonly [number, number])[],
  { width, height }: SketchViewDrawing
): readonly [number, number] => {
  const edge = MARKER_RADIUS + 1;
  const inside = (value: number, size: number): number =>
    Math.min(Math.max(value, edge), size - edge);
  for (const [dx, dy] of NEARBY) {
    const x = inside(spot[0] + dx, width);
    const y = inside(spot[1] + dy, height);
    if (
      taken.every(
        ([otherX, otherY]) =>
          Math.hypot(x - otherX, y - otherY) >= 2 * MARKER_RADIUS
      )
    )
      return [x, y];
  }
  return [inside(spot[0], width), inside(spot[1], height)];
};

/**
 * The drawing of a body type with its marks: the damages numbered in the order given, a number
 * moved aside where another already stands, the paint states as letters. Of two paint states of
 * one panel the later one shows.
 */
const sketchLayout = (
  body: VehicleBody | null,
  marks: readonly SketchMark[]
): SketchLayout => {
  const views = sketchDrawing(body ?? DEFAULT_BODY);
  const paintByPart = new Map<DamagePartCode, SketchMark>();
  for (const mark of marks)
    if (isPaintKind(mark.kind)) paintByPart.set(mark.partCode, mark);
  const taken = new Map<SketchView, (readonly [number, number])[]>(
    views.map(({ view }) => [view, []])
  );
  const paints = new Map<SketchView, SketchPaint[]>(
    views.map(({ view }) => [view, []])
  );
  for (const [part, mark] of paintByPart) {
    const best = bestPlace(views, part);
    for (const { view } of views) {
      if (placeOf(views, part, view) === undefined) continue;
      const letterAt = best?.view === view ? best.shape.at : null;
      if (letterAt !== null) taken.get(view)?.push(letterAt);
      paints.get(view)?.push({
        part,
        kind: mark.kind,
        thicknessUm: mark.thicknessUm,
        isNew: mark.isNew === true,
        letterAt,
      });
    }
  }
  const markers = new Map<SketchView, SketchMarker[]>(
    views.map(({ view }) => [view, []])
  );
  const unplaced: number[] = [];
  let count = 0;
  const numbers = marks.map((mark): number | null => {
    if (isPaintKind(mark.kind)) return null;
    count += 1;
    const place = spotOf(views, mark.partCode, mark.point);
    if (place === undefined) {
      unplaced.push(count);
      return count;
    }
    const drawn = views.find(
      ({ view }) => view === place.view
    ) as SketchViewDrawing;
    const spots = taken.get(place.view) as (readonly [number, number])[];
    const [x, y] = freePlace(place.spot, spots, drawn);
    spots.push([x, y]);
    (markers.get(place.view) as SketchMarker[]).push({
      number: count,
      x,
      y,
      spot: place.spot,
      isNew: mark.isNew === true,
    });
    return count;
  });
  return {
    views: views.map((view) => ({
      ...view,
      paints: paints.get(view.view) as SketchPaint[],
      markers: markers.get(view.view) as SketchMarker[],
    })),
    numbers,
    unplaced,
  };
};

export { isMoved, isPaintKind, MARKER_RADIUS, pointOn, sketchLayout };
export type { SketchLayout, SketchMarker, SketchPaint, SketchViewLayout };
