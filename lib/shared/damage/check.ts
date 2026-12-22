import { fillText } from "@handijitcom/app-kit";
import type { FieldIssue } from "@handijitcom/data";

import type {
  DamageItem,
  DamageMarkInput,
  DamagePoint,
} from "../../types/damage";
import { VEHICLE_TEXTS } from "../texts";
import type { VehicleTexts } from "../texts";
import {
  DAMAGE_LIMITS,
  DAMAGE_PARTS,
  DAMAGE_SIZES,
  MARK_KINDS,
  SKETCH_VIEWS,
  VEHICLE_PARTS,
} from "./constants";
import { isPaintKind } from "./layout";

const isOneOf = (list: readonly string[], value: unknown): boolean =>
  typeof value === "string" && list.includes(value);

const isWhole = (value: unknown, max: number): boolean =>
  Number.isSafeInteger(value) &&
  (value as number) >= 0 &&
  (value as number) <= max;

const isPoint = ({ view, x, y }: DamagePoint): boolean =>
  isOneOf(SKETCH_VIEWS, view) &&
  isWhole(x, DAMAGE_LIMITS.point) &&
  isWhole(y, DAMAGE_LIMITS.point);

/** A checked mark: what is kept, and the fields to correct. */
type DamageCheck = {
  readonly item: DamageItem;
  readonly issues: readonly FieldIssue[];
};

/**
 * Checks a mark, in a form and before it is stored: a part and a kind of the lists, a paint state
 * on a body panel only, the note's length, the thickness's range. A damage keeps no thickness
 * and a paint state no size and no point: they say nothing there.
 */
const checkDamage = (
  input: Omit<DamageMarkInput, "id" | "version">,
  texts: VehicleTexts = VEHICLE_TEXTS
): DamageCheck => {
  const words = texts.damage;
  const issues: FieldIssue[] = [];
  if (!isOneOf(DAMAGE_PARTS, input.partCode))
    issues.push({ field: "partCode", message: words.partRequired });
  const isPaint = isPaintKind(input.kind);
  if (!isOneOf(MARK_KINDS, input.kind))
    issues.push({ field: "kind", message: words.kindRequired });
  else if (isPaint && !isOneOf(VEHICLE_PARTS, input.partCode))
    issues.push({ field: "kind", message: words.paintPanelOnly });
  const size = isPaint ? null : (input.size ?? null);
  if (size !== null && !isOneOf(DAMAGE_SIZES, size))
    issues.push({ field: "size", message: words.sizeInvalid });
  const thicknessUm = isPaint ? (input.thicknessUm ?? null) : null;
  if (thicknessUm !== null && !isWhole(thicknessUm, DAMAGE_LIMITS.thicknessUm))
    issues.push({
      field: "thicknessUm",
      message: fillText(texts.common.wholeNumber, {
        label: words.thickness,
        min: 0,
        max: DAMAGE_LIMITS.thicknessUm,
      }),
    });
  const point = isPaint ? null : (input.point ?? null);
  if (point !== null && !isPoint(point))
    issues.push({ field: "point", message: words.pointInvalid });
  const note = (input.note ?? "").trim();
  if (note.length > DAMAGE_LIMITS.note)
    issues.push({
      field: "note",
      message: fillText(words.noteTooLong, { max: DAMAGE_LIMITS.note }),
    });
  return {
    item: {
      partCode: input.partCode,
      kind: input.kind,
      size,
      thicknessUm,
      point,
      note,
    },
    issues,
  };
};

export { checkDamage };
export type { DamageCheck };
