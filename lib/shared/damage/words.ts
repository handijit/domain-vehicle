import { fillText } from "@handijitcom/app-kit";

import type {
  DamagePartCode,
  SketchMark,
  VehicleBody,
} from "../../types/damage";
import { VEHICLE_TEXTS } from "../texts";
import type { VehicleTexts } from "../texts";
import { sketchLayout } from "./layout";

/** A part's name on a body: a van's tailgate and a pickup's bed have their own words. */
const partName = (
  part: DamagePartCode,
  body: VehicleBody | null = null,
  texts: VehicleTexts = VEHICLE_TEXTS
): string => {
  const own = body === null ? undefined : texts.damage.bodyParts[body];
  return (
    (own as Partial<Record<DamagePartCode, string>> | undefined)?.[part] ??
    texts.damage.parts[part]
  );
};

/** Whole micrometres with the Turkish thousands dot ("1.250 µm"). */
const thicknessText = (
  value: number,
  texts: VehicleTexts = VEHICLE_TEXTS
): string =>
  fillText(texts.damage.thicknessValue, {
    value: String(value).replace(/\B(?=(\d{3})+$)/g, "."),
  });

/** A line of the list beside a drawing, every value ready to print. */
type DamageRow = {
  /** The mark's number on the drawing, or its paint state's letter. */
  readonly sign: string;
  readonly part: string;
  readonly kind: string;
  /** The damage's size or the paint's thickness; blank when not said. */
  readonly size: string;
  readonly note: string;
  /** "Yeni" or "Önceki": the drawing's filled and open marks in words. */
  readonly state: string;
  readonly isNew: boolean;
};

/** The list beside a drawing (a printed slip's table), numbered as the drawing is. */
const damageRows = (
  body: VehicleBody | null,
  marks: readonly SketchMark[],
  texts: VehicleTexts = VEHICLE_TEXTS
): DamageRow[] => {
  const words = texts.damage;
  const { numbers } = sketchLayout(body, marks);
  return marks.map((mark, index) => {
    const number = numbers[index] as number | null;
    return {
      sign:
        number === null
          ? (words.paintLetters as Record<string, string>)[mark.kind]!
          : String(number),
      part: partName(mark.partCode, body, texts),
      kind: words.kinds[mark.kind],
      size:
        mark.size !== null
          ? words.sizes[mark.size]
          : mark.thicknessUm !== null
            ? thicknessText(mark.thicknessUm, texts)
            : "",
      note: mark.note,
      state: mark.isNew === true ? words.stateNew : words.stateKnown,
      isNew: mark.isNew === true,
    };
  });
};

export { damageRows, partName, thicknessText };
export type { DamageRow };
