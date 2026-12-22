import { damageRows } from "@handijitcom/domain-vehicle";
import type { SketchMark, VehicleBody } from "@handijitcom/domain-vehicle";
import { StatusBadge } from "@handijitcom/ui";
import type { ReactElement, ReactNode } from "react";

import { useVehicleTexts } from "./texts-context";

/** Props of `DamageList`. */
type DamageListProps = {
  readonly body: VehicleBody | null;
  /** Every mark of the drawing beside it, in the drawing's order. */
  readonly marks: readonly SketchMark[];
  /** Which of them this list shows, by index; default all. */
  readonly only?: readonly number[];
  /** False for marks that are not on the drawing: no number and no state. Default true. */
  readonly isDrawn?: boolean;
  /** What stands under a line: its photos' count. */
  readonly detail?: (index: number) => ReactNode;
  /** What can be done with a line. */
  readonly actions?: (
    index: number,
    names: { sign: string; part: string }
  ) => ReactNode;
};

/** The damages in words, numbered as the drawing is. */
const DamageList = ({
  body,
  marks,
  only,
  isDrawn = true,
  detail,
  actions,
}: DamageListProps): ReactElement => {
  const texts = useVehicleTexts();
  const rows = damageRows(body, marks, texts);
  return (
    <ul className="hd-damage__list">
      {(only ?? rows.map((_, index) => index)).map((index) => {
        const row = rows[index]!;
        return (
          <li key={index} className="hd-damage__row">
            {isDrawn && (
              <span
                className={
                  row.isNew
                    ? "hd-damage__sign hd-damage__sign--new"
                    : "hd-damage__sign"
                }
              >
                {row.sign}
              </span>
            )}
            <div className="hd-damage__words">
              <span className="hd-damage__part">{row.part}</span>
              <span className="hd-damage__kind">
                {[row.kind, row.size].filter((word) => word !== "").join(" · ")}
              </span>
              {row.note !== "" && (
                <span className="hd-damage__note">{row.note}</span>
              )}
              {detail?.(index)}
            </div>
            {isDrawn && (
              <StatusBadge tone={row.isNew ? "danger" : "neutral"}>
                {row.state}
              </StatusBadge>
            )}
            {actions !== undefined && (
              <div className="hd-damage__actions">
                {actions(index, { sign: row.sign, part: row.part })}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export { DamageList };
export type { DamageListProps };
