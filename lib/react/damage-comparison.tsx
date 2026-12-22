import type {
  DamageComparison,
  SketchMark,
  VehicleBody,
} from "@handijitcom/domain-vehicle";
import { Heading } from "@handijitcom/ui";
import { useMemo } from "react";
import type { ReactElement, ReactNode } from "react";

import { DamageList } from "./damage-list";
import { DamageSketch } from "./damage-sketch";
import { useVehicleTexts } from "./texts-context";

/** Props of `DamageComparisonView`. */
type DamageComparisonViewProps = {
  readonly body: VehicleBody | null;
  /** The service's `damage.compare`: a delivery against its return. */
  readonly comparison: DamageComparison;
  readonly testId?: string;
};

/**
 * What came between two looks at a vehicle: the new damages filled on the drawing and listed
 * first, those that were there before, and those closed in between.
 */
const DamageComparisonView = ({
  body,
  comparison,
  testId,
}: DamageComparisonViewProps): ReactElement => {
  const words = useVehicleTexts().damage;
  const { added, kept, closed } = comparison;
  const marks = useMemo<SketchMark[]>(
    () => [...added.map((mark) => ({ ...mark, isNew: true })), ...kept],
    [added, kept]
  );
  const part = (
    title: string,
    count: number,
    empty: string,
    list: ReactNode
  ): ReactElement => (
    <section className="hd-damage__part-list">
      <Heading level={3}>{title}</Heading>
      {count === 0 ? <p className="hd-damage__empty">{empty}</p> : list}
    </section>
  );
  return (
    <div className="hd-damage" data-testid={testId}>
      <DamageSketch body={body} marks={marks} />
      {part(
        words.addedTitle,
        added.length,
        words.addedEmpty,
        <DamageList body={body} marks={marks} only={added.map((_, i) => i)} />
      )}
      {part(
        words.keptTitle,
        kept.length,
        words.keptEmpty,
        <DamageList
          body={body}
          marks={marks}
          only={kept.map((_, i) => added.length + i)}
        />
      )}
      {closed.length > 0 &&
        part(
          words.closedTitle,
          closed.length,
          "",
          <DamageList body={body} marks={closed} isDrawn={false} />
        )}
    </div>
  );
};

export { DamageComparisonView };
export type { DamageComparisonViewProps };
