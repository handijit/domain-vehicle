import type { SketchMark, SketchView, VehicleBody } from "../../types/damage";
import { VEHICLE_TEXTS } from "../texts";
import type { VehicleTexts } from "../texts";
import { isMoved, isPaintKind, MARKER_RADIUS, sketchLayout } from "./layout";
import type { SketchMarker, SketchPaint, SketchViewLayout } from "./layout";
import type { SketchShape } from "./drawing";

// The drawing for paper: one SVG in black, white and one light grey, so a mark is told apart by
// its number and its fill, never by a colour. An SVG inside an <img> loads no font and no style,
// so everything it needs is written on it.

const BLACK = "#000";
const WHITE = "#fff";
const GREY = "#e4e4e4";
const FAMILY = "Arial, Helvetica, sans-serif";

/** Where each view stands on the sheet, its caption above it. */
const PLACES: Readonly<Record<SketchView, readonly [number, number]>> = {
  left: [0, 18],
  right: [440, 18],
  front: [0, 212],
  top: [220, 212],
  rear: [660, 212],
};
const WIDTH = 860;
const VIEWS_HEIGHT = 384;
const LEGEND = 26;

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

const escapeXml = (text: string): string =>
  text.replace(/[&<>"]/g, (char) => ESCAPES[char] as string);

const round = (value: number): number => Math.round(value * 10) / 10;

const text = (
  x: number,
  y: number,
  content: string,
  attributes: string
): string =>
  `<text x="${round(x)}" y="${round(y)}" font-family="${FAMILY}" ${attributes}>${escapeXml(content)}</text>`;

const shapeSvg = (
  { part, tone, path }: SketchShape,
  painted: ReadonlySet<string | null>
): string => {
  const fill =
    tone === "line"
      ? "none"
      : painted.has(part) || tone === "tyre"
        ? GREY
        : WHITE;
  const width = tone === "shell" ? 2.5 : tone === "line" ? 1 : 1.25;
  return `<path d="${path}" fill="${fill}" stroke="${BLACK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
};

const paintSvg = (
  paint: SketchPaint,
  letters: Record<string, string>
): string => {
  if (paint.letterAt === null) return "";
  const [x, y] = paint.letterAt;
  const bold = `font-size="15" font-weight="700" text-anchor="middle" fill="${BLACK}"`;
  return paint.thicknessUm === null
    ? text(x, y + 5, letters[paint.kind] as string, bold)
    : text(x, y + 1, letters[paint.kind] as string, bold) +
        text(
          x,
          y + 12,
          String(paint.thicknessUm),
          `font-size="10" text-anchor="middle" fill="${BLACK}"`
        );
};

/** The line from a number moved aside to its spot; drawn under every number. */
const leadSvg = ({ x, y, spot }: SketchMarker): string =>
  isMoved({ x, y, spot })
    ? `<path d="M${round(spot[0])} ${round(spot[1])} L${round(x)} ${round(y)}" stroke="${BLACK}" stroke-width="1.5" fill="none"/><circle cx="${round(spot[0])}" cy="${round(spot[1])}" r="2.5" fill="${BLACK}"/>`
    : "";

const markerSvg = ({ number, x, y, isNew }: SketchMarker): string =>
  `<circle cx="${round(x)}" cy="${round(y)}" r="${MARKER_RADIUS}" fill="${isNew ? BLACK : WHITE}" stroke="${BLACK}" stroke-width="2"/>${text(
    x,
    y + 5,
    String(number),
    `font-size="14" font-weight="700" text-anchor="middle" fill="${isNew ? WHITE : BLACK}"`
  )}`;

const viewSvg = (view: SketchViewLayout, texts: VehicleTexts): string => {
  const [left, top] = PLACES[view.view];
  const painted = new Set<string | null>(
    view.paints
      .filter(({ kind }) => kind !== "original")
      .map(({ part }) => part)
  );
  return [
    text(
      left + view.width / 2,
      top - 5,
      texts.damage.views[view.view],
      `font-size="13" text-anchor="middle" fill="${BLACK}"`
    ),
    `<g transform="translate(${left} ${top})">`,
    ...view.shapes.map((shape) => shapeSvg(shape, painted)),
    ...view.paints.map((paint) => paintSvg(paint, texts.damage.paintLetters)),
    ...view.markers.map(leadSvg),
    ...view.markers.map(markerSvg),
    "</g>",
  ].join("");
};

/** The words under the drawing: what an open and a filled mark and each letter there mean. */
const legendSvg = (
  marks: readonly SketchMark[],
  texts: VehicleTexts
): string => {
  const words = texts.damage;
  const damages = marks.filter(({ kind }) => !isPaintKind(kind));
  const y = VIEWS_HEIGHT + 15;
  const entries: { sign: (x: number) => string; label: string }[] = [
    ...[false, true]
      .filter((isNew) =>
        damages.some((mark) => (mark.isNew === true) === isNew)
      )
      .map((isNew) => ({
        sign: (x: number) =>
          `<circle cx="${x + 7}" cy="${y - 4}" r="6" fill="${isNew ? BLACK : WHITE}" stroke="${BLACK}" stroke-width="2"/>`,
        label: isNew ? words.legendNew : words.legendKnown,
      })),
    ...Object.entries(words.paintLetters)
      .filter(([kind]) => marks.some((mark) => mark.kind === kind))
      .map(([kind, letter]) => ({
        sign: (x: number) =>
          text(
            x + 2,
            y,
            letter,
            `font-size="13" font-weight="700" fill="${BLACK}"`
          ),
        label: words.kinds[kind as SketchMark["kind"]],
      })),
  ];
  let x = 6;
  return entries
    .map(({ sign, label }) => {
      const drawn =
        sign(x) + text(x + 20, y, label, `font-size="13" fill="${BLACK}"`);
      // Wide enough for the widest sans-serif face at this size.
      x += 44 + label.length * 6.8;
      return drawn;
    })
    .join("");
};

/**
 * The drawing of a body type with its marks as a standalone SVG for a printed document: black on
 * white, an open circle for a mark known before and a filled one for a new mark, a letter for a
 * paint state, the numbers those of `damageRows`. A blank form when there are no marks.
 */
const damageSketchSvg = (
  body: VehicleBody | null,
  marks: readonly SketchMark[],
  texts: VehicleTexts = VEHICLE_TEXTS
): string => {
  const { views } = sketchLayout(body, marks);
  const height = VIEWS_HEIGHT + (marks.length === 0 ? 0 : LEGEND);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}">${views
    .map((view) => viewSvg(view, texts))
    .join("")}${legendSvg(marks, texts)}</svg>`;
};

/** `damageSketchSvg` as the `data:` URL a document template's image takes. */
const damageSketchImage = (
  body: VehicleBody | null,
  marks: readonly SketchMark[],
  texts: VehicleTexts = VEHICLE_TEXTS
): string => {
  const bytes = new TextEncoder().encode(damageSketchSvg(body, marks, texts));
  return `data:image/svg+xml;base64,${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))}`;
};

export { damageSketchImage, damageSketchSvg };
