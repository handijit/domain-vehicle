import { fillText } from "@handijitcom/app-kit";
import {
  DEFAULT_BODY,
  isMoved,
  MARKER_RADIUS,
  pointOn,
  sketchLayout,
} from "@handijitcom/domain-vehicle";
import type {
  DamagePartCode,
  DamagePoint,
  SketchMark,
  SketchMarker,
  SketchPaint,
  SketchViewLayout,
  VehicleBody,
} from "@handijitcom/domain-vehicle";
import { useMemo } from "react";
import type { MouseEvent, ReactElement } from "react";

import { useVehicleTexts } from "./texts-context";

/** Props of `DamageSketch`. */
type DamageSketchProps = {
  /** The vehicle's body type; null draws the default one. */
  readonly body: VehicleBody | null;
  /** The marks, numbered in this order. */
  readonly marks: readonly SketchMark[];
  /**
   * A part was pressed, with the spot on it. The drawing is for the pointer and touch only: the
   * screen offers the same through the list of parts (`DamageEditor` does), for the keyboard and
   * screen readers. Without it the drawing is only looked at.
   */
  readonly onPick?: (part: DamagePartCode, point: DamagePoint | null) => void;
  readonly testId?: string;
};

const Paint = ({ paint }: { paint: SketchPaint }): ReactElement | null => {
  const letters = useVehicleTexts().damage.paintLetters as Readonly<
    Record<string, string>
  >;
  if (paint.letterAt === null) return null;
  const [x, y] = paint.letterAt;
  const isMeasured = paint.thicknessUm !== null;
  return (
    <>
      <text className="hd-damage__letter" x={x} y={isMeasured ? y + 1 : y + 5}>
        {letters[paint.kind]}
      </text>
      {isMeasured && (
        <text className="hd-damage__thickness" x={x} y={y + 13}>
          {paint.thicknessUm}
        </text>
      )}
    </>
  );
};

const Lead = ({ marker }: { marker: SketchMarker }): ReactElement | null =>
  isMoved(marker) ? (
    <>
      <path
        className="hd-damage__lead"
        d={`M${marker.spot[0]} ${marker.spot[1]} L${marker.x} ${marker.y}`}
      />
      <circle
        className="hd-damage__spot"
        cx={marker.spot[0]}
        cy={marker.spot[1]}
        r={2.5}
      />
    </>
  ) : null;

const View = ({
  view,
  body,
  onPick,
}: {
  view: SketchViewLayout;
  body: VehicleBody | null;
  onPick: DamageSketchProps["onPick"];
}): ReactElement => {
  const texts = useVehicleTexts();
  const tints = new Map(view.paints.map(({ part, kind }) => [part, kind]));
  const press =
    onPick === undefined
      ? undefined
      : (event: MouseEvent<SVGSVGElement>): void => {
          const part = (event.target as Element).getAttribute(
            "data-part"
          ) as DamagePartCode | null;
          if (part === null) return;
          const box = event.currentTarget.getBoundingClientRect();
          onPick(
            part,
            pointOn(
              body,
              view.view,
              part,
              ((event.clientX - box.left) / box.width) * view.width,
              ((event.clientY - box.top) / box.height) * view.height
            )
          );
        };
  return (
    <div className={`hd-damage__view hd-damage__view--${view.view}`}>
      <span className="hd-damage__caption">
        {texts.damage.views[view.view]}
      </span>
      <svg
        className="hd-damage__drawing"
        viewBox={`0 0 ${view.width} ${view.height}`}
        onClick={press}
      >
        {view.shapes.map((shape) => (
          <path
            key={shape.path}
            className={[
              "hd-damage__shape",
              `hd-damage__shape--${shape.tone}`,
              ...(shape.part !== null && tints.has(shape.part)
                ? [`hd-damage__shape--${tints.get(shape.part) as string}`]
                : []),
              ...(shape.part === null ? ["hd-damage__shape--still"] : []),
            ].join(" ")}
            d={shape.path}
            data-part={shape.part ?? undefined}
          />
        ))}
        {/* A press on a number goes to the part under it, so a second damage fits beside it. */}
        <g className="hd-damage__marks">
          {view.paints.map((paint) => (
            <Paint key={paint.part} paint={paint} />
          ))}
          {view.markers.map((marker) => (
            <Lead key={marker.number} marker={marker} />
          ))}
          {view.markers.map((marker) => (
            <g
              key={marker.number}
              className={
                marker.isNew
                  ? "hd-damage__marker hd-damage__marker--new"
                  : "hd-damage__marker"
              }
            >
              <circle cx={marker.x} cy={marker.y} r={MARKER_RADIUS} />
              <text x={marker.x} y={marker.y + 5}>
                {marker.number}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
};

/**
 * The drawing of a vehicle's body type with its damages: five views side by side, stacked in a
 * narrow place. A damage known before is an open circle, a new one a filled one, each with the
 * number it has in the list; a panel's paint state is a letter on a tinted panel.
 */
const DamageSketch = ({
  body,
  marks,
  onPick,
  testId,
}: DamageSketchProps): ReactElement => {
  const words = useVehicleTexts().damage;
  const layout = useMemo(() => sketchLayout(body, marks), [body, marks]);
  const name = words.bodies[body ?? DEFAULT_BODY];
  return (
    <div className="hd-damage__sketch" data-testid={testId}>
      <div
        className={
          onPick === undefined
            ? "hd-damage__views"
            : "hd-damage__views hd-damage__views--pick"
        }
        role="img"
        aria-label={
          marks.length === 0
            ? fillText(words.summaryEmpty, { body: name })
            : fillText(words.summary, { body: name, count: marks.length })
        }
      >
        {layout.views.map((view) => (
          <View key={view.view} view={view} body={body} onPick={onPick} />
        ))}
      </div>
      {layout.unplaced.length > 0 && (
        <p className="hd-damage__unplaced">
          {fillText(words.unplaced, { numbers: layout.unplaced.join(", ") })}
        </p>
      )}
    </div>
  );
};

export { DamageSketch };
export type { DamageSketchProps };
