import { fillText } from "@handijitcom/app-kit";
import { isPaintKind } from "@handijitcom/domain-vehicle";
import type {
  DamageItem,
  DamageMark,
  DamageMarkId,
  SketchMark,
  VehicleBody,
} from "@handijitcom/domain-vehicle";
import { Button, UISize, UIVariant } from "@handijitcom/ui";
import { useMemo, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { DamageDialog } from "./damage-dialog";
import type { DamageStart } from "./damage-dialog";
import { DamageList } from "./damage-list";
import { DamageSketch } from "./damage-sketch";
import { useVehicleTexts } from "./texts-context";

/** A mark being written: not stored yet, or one of this same record. */
type DamageDraft = DamageItem & {
  /** Names it on the screen until it is stored; its photos are kept by it. */
  readonly key: string;
  readonly id: DamageMarkId | null;
  readonly version?: number;
};

/** Props of `DamageEditor`. */
type DamageEditorProps = {
  readonly body: VehicleBody | null;
  /** The damages of earlier records: shown first, not changed here. */
  readonly known?: readonly DamageMark[];
  /** This record's own marks. */
  readonly value: readonly DamageDraft[];
  readonly onChange: (value: DamageDraft[]) => void;
  /** Offers the paint states too (an appraisal). Default false: damages only (a handover). */
  readonly withPaint?: boolean;
  /** Only looked at: nothing is added, changed or removed. */
  readonly isReadOnly?: boolean;
  /** Closes an earlier damage as repaired: the vehicle's own page gives it, a handover does not. */
  readonly onRepair?: (mark: DamageMark) => void;
  /** The photos' field of the open dialog, by the mark's key (app-kit's `PhotoDropZone`). */
  readonly renderPhotos?: (key: string) => ReactNode;
  /** How many photos a mark has, by its key; an earlier mark's key is its id. */
  readonly photoCount?: (key: string) => number;
  readonly testId?: string;
};

/** This record's stored marks as the editor takes them (the service's `list`, by source). */
const draftsOf = (marks: readonly DamageMark[]): DamageDraft[] =>
  marks.map(
    ({ id, version, partCode, kind, size, thicknessUm, point, note }) => ({
      key: id,
      id,
      version,
      partCode,
      kind,
      size,
      thicknessUm,
      point,
      note,
    })
  );

type OpenDialog = DamageStart & { readonly key: string };

/**
 * A vehicle's damages: the drawing to press on, the same through a button and the list of parts,
 * and the damages in words with what can be done with each. The marks stay with the page
 * (`value`) until it stores them with its own record (`damage.record`).
 */
const DamageEditor = ({
  body,
  known = [],
  value,
  onChange,
  withPaint = false,
  isReadOnly = false,
  onRepair,
  renderPhotos,
  photoCount,
  testId,
}: DamageEditorProps): ReactElement => {
  const words = useVehicleTexts().damage;
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const marks = useMemo<SketchMark[]>(
    () => [...known, ...value.map((draft) => ({ ...draft, isNew: true }))],
    [known, value]
  );

  const add = (
    partCode: DamageStart["partCode"],
    point: DamageStart["point"]
  ): void => {
    setDialog({ key: crypto.randomUUID(), partCode, point, item: null });
  };
  const save = (key: string, item: DamageItem): void => {
    onChange(
      value.some((draft) => draft.key === key)
        ? value.map((draft) =>
            draft.key === key ? { ...draft, ...item } : draft
          )
        : [...value, { key, id: null, ...item }]
    );
    setDialog(null);
  };
  const remove = (key: string): void => {
    onChange(value.filter((draft) => draft.key !== key));
    // The pressed button goes with its line.
    addButton.current?.focus();
  };

  const count = (index: number): ReactNode => {
    const key = known[index]?.id ?? value[index - known.length]!.key;
    const photos = photoCount?.(key) ?? 0;
    return photos === 0 ? null : (
      <span className="hd-damage__note">
        {fillText(words.photoCount, { count: photos })}
      </span>
    );
  };

  const actions = (
    index: number,
    names: { sign: string; part: string }
  ): ReactNode => {
    const mark = known[index];
    if (mark !== undefined)
      return onRepair === undefined ? null : (
        <Button
          type="button"
          variant={UIVariant.GHOST}
          size={UISize.SMALL}
          aria-label={fillText(words.repairOf, names)}
          onClick={() => {
            onRepair(mark);
          }}
        >
          {words.repair}
        </Button>
      );
    const draft = value[index - known.length]!;
    return (
      <>
        <Button
          type="button"
          variant={UIVariant.GHOST}
          size={UISize.SMALL}
          aria-label={fillText(words.editOf, names)}
          onClick={() => {
            setDialog({
              key: draft.key,
              partCode: draft.partCode,
              point: draft.point,
              item: draft,
            });
          }}
        >
          {words.edit}
        </Button>
        <Button
          type="button"
          variant={UIVariant.GHOST}
          size={UISize.SMALL}
          aria-label={fillText(words.removeOf, names)}
          onClick={() => {
            remove(draft.key);
          }}
        >
          {words.remove}
        </Button>
      </>
    );
  };

  return (
    <div className="hd-damage" data-testid={testId}>
      <DamageSketch
        body={body}
        marks={marks}
        {...(isReadOnly ? {} : { onPick: add })}
      />
      {!isReadOnly && (
        <div className="hd-damage__toolbar">
          <span className="hd-damage__hint">{words.pickHint}</span>
          <Button
            type="button"
            ref={addButton}
            variant={UIVariant.SECONDARY}
            onClick={() => {
              add(null, null);
            }}
          >
            {words.add}
          </Button>
        </div>
      )}
      {marks.length === 0 ? (
        <p className="hd-damage__empty">{words.listEmpty}</p>
      ) : (
        <DamageList
          body={body}
          marks={marks}
          detail={count}
          {...(isReadOnly ? {} : { actions })}
        />
      )}
      {dialog !== null && (
        <DamageDialog
          key={dialog.key}
          body={body}
          start={dialog}
          withPaint={withPaint}
          paintedParts={value
            .filter(({ key, kind }) => key !== dialog.key && isPaintKind(kind))
            .map(({ partCode }) => partCode)}
          onClose={() => {
            setDialog(null);
          }}
          onSave={(item) => {
            save(dialog.key, item);
          }}
        >
          {renderPhotos?.(dialog.key)}
        </DamageDialog>
      )}
    </div>
  );
};

export { DamageEditor, draftsOf };
export type { DamageDraft, DamageEditorProps };
