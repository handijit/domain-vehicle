import type {
  DamagePartCode,
  SketchView,
  VehicleBody,
} from "../../types/damage";
import { arch, boxOf, circle, mirrored, polygon, polyline } from "./path";
import type { Box, Corner } from "./path";

// The drawings of the body types, the package's own: one set of measures per body, from which the
// side, the front, the top and the rear are built, so the views agree with each other. The line
// language is handijit.com's: a heavy ink outline, thin ink seams, paper inside. A side view is
// drawn once, the front of the vehicle on the left; the right side is its mirror image.

/** How a shape is painted: `shell` the heavy outline, `line` a thin open line. */
type ShapeTone = "shell" | "panel" | "glass" | "light" | "tyre" | "line";

/** One shape of a view, in drawing order. */
type SketchShape = {
  /** The part it belongs to; null for a shape drawn only for the look. */
  readonly part: DamagePartCode | null;
  readonly tone: ShapeTone;
  readonly path: string;
  readonly box: Box;
  /** Where a mark without a point stands. */
  readonly at: readonly [number, number];
};

/** One view: its size and its shapes. */
type SketchViewDrawing = {
  readonly view: SketchView;
  readonly width: number;
  readonly height: number;
  readonly shapes: readonly SketchShape[];
};

/** The drawing of a body type: the five views, in `SKETCH_VIEWS` order. */
type SketchDrawing = readonly SketchViewDrawing[];

/** The measures of a body in the side view, the front at x 14 and the rear at x 406. */
type Measures = {
  /** The bonnet's height at the front and at the windscreen, and where that is. */
  readonly hoodFront: number;
  readonly hood: number;
  readonly cowl: number;
  /** The roof's height, start and end; where the rear glass ends and how high that is. */
  readonly roof: number;
  readonly roofFront: number;
  readonly roofRear: number;
  readonly tail: number;
  readonly deck: number;
  /** The lower edge of the windows. */
  readonly belt: number;
  /** The front edge of the front door, the seam between the doors, the rear door's end. */
  readonly doors: readonly [number, number, number];
  readonly wheels: readonly [number, number];
  /** Half the roof's width in the front view. */
  readonly cab: number;
  /** What is behind: a boot lid, a tailgate with its window, or an open bed with its gate. */
  readonly back: "boot" | "gate" | "bed";
  /** The rear side panel goes up to the roof instead of a window. */
  readonly isPanelled?: boolean;
};

const MEASURES: Readonly<Record<VehicleBody, Measures>> = {
  sedan: {
    hoodFront: 88,
    hood: 74,
    cowl: 134,
    roof: 32,
    roofFront: 184,
    roofRear: 268,
    tail: 332,
    deck: 72,
    belt: 74,
    doors: [140, 214, 288],
    wheels: [88, 330],
    cab: 58,
    back: "boot",
  },
  hatchback: {
    hoodFront: 88,
    hood: 74,
    cowl: 130,
    roof: 30,
    roofFront: 180,
    roofRear: 330,
    tail: 396,
    deck: 74,
    belt: 74,
    doors: [138, 214, 290],
    wheels: [88, 334],
    cab: 58,
    back: "gate",
  },
  suv: {
    hoodFront: 76,
    hood: 64,
    cowl: 128,
    roof: 18,
    roofFront: 170,
    roofRear: 374,
    tail: 400,
    deck: 68,
    belt: 64,
    doors: [138, 214, 290],
    wheels: [88, 334],
    cab: 64,
    back: "gate",
  },
  van: {
    hoodFront: 84,
    hood: 68,
    cowl: 92,
    roof: 10,
    roofFront: 142,
    roofRear: 394,
    tail: 403,
    deck: 30,
    belt: 66,
    doors: [112, 180, 262],
    wheels: [78, 336],
    cab: 74,
    back: "gate",
    isPanelled: true,
  },
  pickup: {
    hoodFront: 78,
    hood: 66,
    cowl: 126,
    roof: 20,
    roofFront: 168,
    roofRear: 252,
    tail: 274,
    deck: 68,
    belt: 66,
    doors: [136, 204, 268],
    wheels: [86, 336],
    cab: 60,
    back: "bed",
  },
};

const LONG = 420;
const SHORT = 200;
const HEIGHT = 170;
/** The body's lower edge, the top of the bumpers and the wheels' centre. */
const SILL = 133;
const BUMPER = 111;
const AXLE = 126;
const TYRE = 24;
const ARCH = 30;

const shape = (
  part: DamagePartCode | null,
  tone: ShapeTone,
  path: string,
  at?: readonly [number, number]
): SketchShape => {
  const box = boxOf(path);
  const [x, y, width, height] = box;
  return { part, tone, path, box, at: at ?? [x + width / 2, y + height / 2] };
};

const sideShapes = (m: Measures): SketchShape[] => {
  const [front, seam, rear] = m.doors;
  const [frontWheel, rearWheel] = m.wheels;
  const hoodAt = (x: number): number =>
    m.hoodFront + ((m.hood - m.hoodFront) * (x - 30)) / (m.cowl - 30);
  const glassTop = m.roof + 9;
  const glassBottom = m.belt - 4;
  // The rear light stands under the deck, or under the windows of a body without one.
  const lamp = Math.max(m.deck, m.belt) + 6;
  const quarterTop = m.isPanelled === true ? m.roof + 12 : m.belt;
  const windows = [
    polygon([
      [front + 5, glassBottom],
      [Math.max(m.roofFront + 3, front + 8), glassTop],
      [seam - 3, glassTop],
      [seam - 3, glassBottom],
    ]),
    polygon([
      [seam + 4, glassTop],
      [Math.min(m.roofRear - 3, rear - 4), glassTop],
      [rear - 4, glassBottom],
      [seam + 4, glassBottom],
    ]),
    // A third window behind the doors, where the roof goes on past them.
    ...(m.isPanelled !== true && m.roofRear > rear + 20
      ? [
          polygon([
            [rear + 4, glassTop],
            [m.roofRear - 6, glassTop],
            [m.tail - 20, glassBottom],
            [rear + 4, glassBottom],
          ]),
        ]
      : []),
  ].join(" ");
  const wheel = (part: DamagePartCode, cx: number): SketchShape[] => [
    shape(null, "panel", arch(cx, AXLE, ARCH, SILL + 3)),
    shape(part, "tyre", circle(cx, AXLE, TYRE)),
    shape(null, "panel", circle(cx, AXLE, 13)),
    shape(null, "line", circle(cx, AXLE, 4)),
  ];
  return [
    shape(
      "roof",
      "shell",
      polygon([
        [14, BUMPER, 6],
        [17, m.hoodFront + 4, 8],
        [32, m.hoodFront, 10],
        [m.cowl, m.hood, 6],
        [m.roofFront, m.roof, 16],
        [m.roofRear, m.roof, 14],
        [m.tail, m.deck, 8],
        [403, m.deck + (m.back === "gate" ? 10 : 2), 6],
        [407, BUMPER, 6],
        [406, SILL + 1, 8],
        [15, SILL + 1, 8],
      ]),
      [(m.roofFront + m.roofRear) / 2, m.roof + 4]
    ),
    shape(
      "left_front_fender",
      "panel",
      polygon([
        [53, hoodAt(53) + 3],
        [m.cowl, m.hood + 3],
        [front - 2, m.belt + 2],
        [front - 2, SILL],
        [53, SILL],
      ]),
      [frontWheel + 2, hoodAt(frontWheel) + 10]
    ),
    shape(
      "left_front_door",
      "panel",
      polygon([
        [front + 1, m.belt],
        [seam - 1, m.belt],
        [seam - 1, SILL],
        [front + 1, SILL],
      ])
    ),
    shape(
      "left_rear_door",
      "panel",
      polygon([
        [seam + 1, m.belt],
        [rear - 1, m.belt],
        [rear - 1, SILL],
        [seam + 1, SILL],
      ])
    ),
    shape(
      "left_rear_fender",
      "panel",
      polygon([
        [rear + 2, quarterTop],
        [m.isPanelled === true ? 398 : 400, quarterTop + 4],
        [404, BUMPER - 2],
        [369, BUMPER - 2],
        [369, SILL],
        [rear + 2, SILL],
      ]),
      [rearWheel, (quarterTop + AXLE - ARCH) / 2 + 2]
    ),
    shape("left_windows", "glass", windows, [
      (Math.max(m.roofFront, front) + seam) / 2 + 4,
      (glassTop + glassBottom) / 2,
    ]),
    shape(
      "left_headlight",
      "light",
      polygon([
        [18, m.hoodFront + 7],
        [50, hoodAt(50) + 5],
        [47, BUMPER - 3],
        [17, BUMPER - 3],
      ])
    ),
    shape(
      "front_bumper",
      "panel",
      polygon([
        [15, BUMPER],
        [51, BUMPER],
        [51, SILL],
        [16, SILL, 7],
      ])
    ),
    shape(
      "left_taillight",
      "light",
      polygon([
        [388, lamp],
        [403, lamp],
        [405, BUMPER - 3],
        [388, BUMPER - 3],
      ])
    ),
    shape(
      "rear_bumper",
      "panel",
      polygon([
        [371, BUMPER],
        [406, BUMPER],
        [405, SILL, 7],
        [371, SILL],
      ])
    ),
    ...wheel("left_front_wheel", frontWheel),
    ...wheel("left_rear_wheel", rearWheel),
    ...[seam, rear].map((x) =>
      shape(
        null,
        "line",
        polyline([
          [x - 18, m.belt + 11],
          [x - 8, m.belt + 11],
        ])
      )
    ),
    shape(
      "left_mirror",
      "panel",
      polygon([
        [front + 2, m.belt - 13],
        [front + 19, m.belt - 15],
        [front + 20, m.belt - 3],
        [front + 5, m.belt - 2],
      ])
    ),
  ];
};

const SIDE_OF: Readonly<Record<string, DamagePartCode>> = {
  left_front_fender: "right_front_fender",
  left_front_door: "right_front_door",
  left_rear_door: "right_rear_door",
  left_rear_fender: "right_rear_fender",
  left_windows: "right_windows",
  left_mirror: "right_mirror",
  left_headlight: "right_headlight",
  left_taillight: "right_taillight",
  left_front_wheel: "right_front_wheel",
  left_rear_wheel: "right_rear_wheel",
};

/** The same shapes seen from the other side. */
const otherSide = (
  shapes: readonly SketchShape[],
  width: number
): SketchShape[] =>
  shapes.map(({ part, tone, path, at }) =>
    shape(
      part === null ? null : (SIDE_OF[part] ?? part),
      tone,
      mirrored(path, width),
      [width - at[0], at[1]]
    )
  );

/** The corners given, then the same ones on the other side of the middle, back to the start. */
const symmetric = (half: readonly Corner[], middle: number): string =>
  polygon([
    ...half,
    ...half
      .map(([x, y, radius]): Corner => [2 * middle - x, y, radius])
      .reverse(),
  ]);

const topShapes = (m: Measures): SketchShape[] => {
  const middle = HEIGHT / 2;
  // Drawn across: a half is given above the middle line and mirrored below it.
  const across = (half: readonly Corner[]): string =>
    polygon([
      ...half,
      ...half
        .map(([x, y, radius]): Corner => [x, 2 * middle - y, radius])
        .reverse(),
    ]);
  const upper = polygon([
    [m.cowl + 17, middle - 55],
    [m.cowl + 20, middle - 73, 4],
    [m.cowl + 33, middle - 73, 4],
    [m.cowl + 33, middle - 55],
  ]);
  const lower = polygon([
    [m.cowl + 17, middle + 55],
    [m.cowl + 33, middle + 55],
    [m.cowl + 33, middle + 73, 4],
    [m.cowl + 20, middle + 73, 4],
  ]);
  const hasRearGlass = m.tail - m.roofRear > 14;
  return [
    // The front is on the left, so the vehicle's right side is up.
    shape("right_mirror", "panel", upper),
    shape("left_mirror", "panel", lower),
    shape(
      null,
      "shell",
      across([
        [14, middle - 54, 26],
        [406, middle - 57, 18],
      ])
    ),
    shape(
      "hood",
      "panel",
      across([
        [25, middle - 40, 16],
        [m.cowl, middle - 49],
      ])
    ),
    shape(
      "windscreen",
      "glass",
      across([
        [m.cowl + 5, middle - 48],
        [m.roofFront - 1, middle - 41],
      ])
    ),
    shape(
      "roof",
      "panel",
      across([
        [m.roofFront + 4, middle - 42],
        [m.roofRear - 3, middle - 42],
      ])
    ),
    ...(hasRearGlass
      ? [
          shape(
            "rear_window",
            "glass",
            across([
              [m.roofRear + 2, middle - 41],
              [m.tail - 4, middle - 47],
            ])
          ),
        ]
      : []),
    ...(m.back === "boot"
      ? [
          shape(
            "trunk_lid",
            "panel",
            across([
              [m.tail + 1, middle - 48],
              [397, middle - 44, 12],
            ])
          ),
        ]
      : []),
    ...(m.back === "bed"
      ? [
          shape(
            null,
            "line",
            across([
              [m.tail + 4, middle - 48],
              [386, middle - 48],
            ])
          ),
          ...[-32, -16, 0, 16, 32].map((y) =>
            shape(
              null,
              "line",
              polyline([
                [m.tail + 14, middle + y],
                [376, middle + y],
              ])
            )
          ),
          shape(
            "trunk_lid",
            "panel",
            across([
              [389, middle - 48],
              [401, middle - 47],
            ])
          ),
        ]
      : []),
  ];
};

/** The outline both ends share: the cabin over the body. */
const endShell = (m: Measures): SketchShape =>
  shape(
    null,
    "shell",
    symmetric(
      [
        [16, SILL + 1, 8],
        [15, BUMPER, 6],
        [18, m.hood + 8, 10],
        [28, m.hood - 2, 6],
        [100 - m.cab, m.roof, 14],
      ],
      100
    )
  );

const endWheels = (): SketchShape[] =>
  [40, 160].map((x) =>
    shape(
      null,
      "tyre",
      polygon([
        [x - 13, SILL + 1, 1],
        [x + 13, SILL + 1, 1],
        [x + 13, AXLE + TYRE, 4],
        [x - 13, AXLE + TYRE, 4],
      ])
    )
  );

const endBumper = (part: DamagePartCode): SketchShape =>
  shape(
    part,
    "panel",
    symmetric(
      [
        [17, SILL, 7],
        [16, BUMPER],
      ],
      100
    ),
    // Beside the number plate, which stands in the middle.
    [58, (BUMPER + SILL) / 2]
  );

const plate = (y: number): SketchShape =>
  shape(
    null,
    "panel",
    symmetric(
      [
        [81, y + 10, 2],
        [81, y, 2],
      ],
      100
    )
  );

const frontShapes = (m: Measures): SketchShape[] => {
  const mirror = polygon([
    [7, m.hood - 18, 4],
    [27, m.hood - 17],
    [29, m.hood - 5],
    [8, m.hood - 4, 4],
  ]);
  const light = polygon([
    [21, m.hoodFront + 4],
    [60, m.hoodFront + 7],
    [54, BUMPER - 3],
    [20, BUMPER - 3],
  ]);
  return [
    ...endWheels(),
    // Facing the vehicle, its right side is on the left.
    shape("right_mirror", "panel", mirror),
    shape("left_mirror", "panel", mirrored(mirror, SHORT)),
    endShell(m),
    shape(
      "windscreen",
      "glass",
      symmetric(
        [
          [36, m.hood - 4],
          [100 - m.cab + 8, m.roof + 8, 6],
        ],
        100
      )
    ),
    shape(
      "hood",
      "panel",
      symmetric(
        [
          [24, m.hoodFront + 1],
          [32, m.hood],
        ],
        100
      )
    ),
    shape("right_headlight", "light", light),
    shape("left_headlight", "light", mirrored(light, SHORT)),
    shape(
      null,
      "line",
      symmetric(
        [
          [68, BUMPER - 4],
          [66, m.hoodFront + 7],
        ],
        100
      )
    ),
    shape(
      null,
      "line",
      polyline([
        [72, (BUMPER + m.hoodFront + 3) / 2],
        [128, (BUMPER + m.hoodFront + 3) / 2],
      ])
    ),
    endBumper("front_bumper"),
    plate(BUMPER + 6),
  ];
};

const rearShapes = (m: Measures): SketchShape[] => {
  const light = polygon([
    [20, m.hood + 10],
    [36, m.hood + 10],
    [36, BUMPER - 3],
    [19, BUMPER - 3],
  ]);
  const isGate = m.back === "gate";
  const window = shape(
    "rear_window",
    "glass",
    symmetric(
      [
        [isGate ? 42 : 38, m.hood - (isGate ? 8 : 5)],
        [100 - m.cab + (isGate ? 14 : 10), m.roof + (isGate ? 14 : 9), 6],
      ],
      100
    )
  );
  return [
    ...endWheels(),
    endShell(m),
    ...(isGate ? [] : [window]),
    shape(
      "trunk_lid",
      "panel",
      isGate
        ? symmetric(
            [
              [40, BUMPER - 3],
              [40, m.hood + 6],
              [34, m.hood - 2],
              [100 - m.cab + 7, m.roof + 7, 8],
            ],
            100
          )
        : symmetric(
            [
              [40, BUMPER - 3],
              [38, m.hood],
            ],
            100
          ),
      [62, (m.hood + BUMPER) / 2]
    ),
    ...(isGate ? [window] : []),
    // Seen from behind, left is left.
    shape("left_taillight", "light", light),
    shape("right_taillight", "light", mirrored(light, SHORT)),
    plate(BUMPER - 21),
    endBumper("rear_bumper"),
  ];
};

const drawingOf = (m: Measures): SketchDrawing => {
  const side = sideShapes(m);
  const view = (
    name: SketchView,
    width: number,
    shapes: readonly SketchShape[]
  ): SketchViewDrawing => ({ view: name, width, height: HEIGHT, shapes });
  return [
    view("left", LONG, side),
    view("right", LONG, otherSide(side, LONG)),
    view("front", SHORT, frontShapes(m)),
    view("top", LONG, topShapes(m)),
    view("rear", SHORT, rearShapes(m)),
  ];
};

const drawings = new Map<VehicleBody, SketchDrawing>();

/** The drawing of a body type, built once. */
const sketchDrawing = (body: VehicleBody): SketchDrawing => {
  const known = drawings.get(body);
  if (known !== undefined) return known;
  const drawing = drawingOf(MEASURES[body]);
  drawings.set(body, drawing);
  return drawing;
};

export { sketchDrawing };
export type { ShapeTone, SketchDrawing, SketchShape, SketchViewDrawing };
