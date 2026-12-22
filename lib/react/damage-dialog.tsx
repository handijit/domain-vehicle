import {
  checkDamage,
  DAMAGE_KINDS,
  DAMAGE_PARTS,
  DAMAGE_SIZES,
  isPaintKind,
  MARK_KINDS,
  partName,
  VEHICLE_PARTS,
} from "@handijitcom/domain-vehicle";
import type {
  DamageItem,
  DamagePartCode,
  DamagePoint,
  DamageSize,
  MarkKind,
  VehicleBody,
} from "@handijitcom/domain-vehicle";
import {
  ChipGroup,
  Combobox,
  Field,
  FormDialog,
  FormGrid,
  FormGridItem,
  Input,
  Select,
  Textarea,
} from "@handijitcom/ui";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { useVehicleTexts } from "./texts-context";

/** What the dialog opens with: a pressed part, a stored mark, or nothing. */
type DamageStart = {
  readonly partCode: DamagePartCode | null;
  readonly point: DamagePoint | null;
  readonly item: DamageItem | null;
};

type DamageDialogProps = {
  readonly body: VehicleBody | null;
  readonly start: DamageStart;
  /** Paint states are offered beside the damages. */
  readonly withPaint: boolean;
  /** The panels whose paint state is already written here. */
  readonly paintedParts: readonly DamagePartCode[];
  readonly onClose: () => void;
  readonly onSave: (item: DamageItem) => void;
  /** The photos' field. */
  readonly children?: ReactNode;
};

const DamageDialog = ({
  body,
  start,
  withPaint,
  paintedParts,
  onClose,
  onSave,
  children,
}: DamageDialogProps): ReactElement => {
  const texts = useVehicleTexts();
  const words = texts.damage;
  const { item } = start;
  const [part, setPart] = useState(start.partCode);
  const [kind, setKind] = useState<MarkKind | null>(item?.kind ?? null);
  const [size, setSize] = useState<DamageSize | null>(item?.size ?? null);
  const [thickness, setThickness] = useState(
    item === null || item.thicknessUm === null ? "" : String(item.thicknessUm)
  );
  const [note, setNote] = useState(item?.note ?? "");
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const [isDirty, setDirty] = useState(false);

  const changed = (field: string): void => {
    setDirty(true);
    setErrors((found) =>
      Object.fromEntries(
        Object.entries(found).filter(([name]) => name !== field)
      )
    );
  };
  const isPanel =
    part !== null && (VEHICLE_PARTS as readonly string[]).includes(part);
  // A paint state is a body panel's only; a light or a wheel is offered the damages alone.
  const kinds: readonly MarkKind[] =
    withPaint && (part === null || isPanel) ? MARK_KINDS : DAMAGE_KINDS;
  const isPaint = kind !== null && isPaintKind(kind);

  const save = (): void => {
    const checked = checkDamage(
      {
        partCode: part as DamagePartCode,
        kind: kind as MarkKind,
        size,
        thicknessUm: thickness.trim() === "" ? null : Number(thickness),
        // The spot is a spot of the pressed part; another part chosen has none.
        point: part === start.partCode ? start.point : null,
        note,
      },
      texts
    );
    const found: Record<string, string> = {};
    for (const { field, message } of checked.issues) found[field] ??= message;
    if (isPaint && part !== null && paintedParts.includes(part))
      found.partCode = words.paintTaken;
    setErrors(found);
    if (Object.keys(found).length === 0) onSave(checked.item);
  };

  const choose = (value: MarkKind | null): void => {
    setKind(value);
    changed("kind");
  };
  const kindOptions = kinds.map((value) => ({
    value,
    label: words.kinds[value],
  }));

  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={item === null ? words.addTitle : words.editTitle}
      submitLabel={words.save}
      cancelLabel={words.cancel}
      onSubmit={save}
      isDirty={isDirty}
      testId="damage-dialog"
    >
      <FormGrid>
        <FormGridItem span={12}>
          <Field label={words.part} error={errors.partCode} isRequired>
            {(props) => (
              <Combobox<DamagePartCode>
                {...props}
                label={words.part}
                labels={{
                  placeholder: words.partPlaceholder,
                  searchPlaceholder: words.partSearch,
                  emptyMessage: words.partNone,
                  closeLabel: words.cancel,
                }}
                options={DAMAGE_PARTS.map((value) => ({
                  value,
                  label: partName(value, body, texts),
                }))}
                value={part}
                onChange={(value) => {
                  setPart(value);
                  changed("partCode");
                }}
              />
            )}
          </Field>
        </FormGridItem>
        <FormGridItem span={12}>
          <Field label={words.kind} error={errors.kind} isRequired>
            {(props) =>
              withPaint ? (
                <Select<MarkKind>
                  {...props}
                  label={words.kind}
                  placeholder={words.kindPlaceholder}
                  options={kindOptions}
                  value={kind}
                  onChange={choose}
                />
              ) : (
                <ChipGroup<MarkKind>
                  {...props}
                  label={words.kind}
                  options={kindOptions}
                  value={kind}
                  onChange={choose}
                />
              )
            }
          </Field>
        </FormGridItem>
        <FormGridItem span={12}>
          {isPaint ? (
            <Field
              label={words.thickness}
              hint={words.thicknessHint}
              error={errors.thicknessUm}
            >
              {(props) => (
                <Input
                  {...props}
                  inputMode="numeric"
                  value={thickness}
                  onChange={(event) => {
                    setThickness(event.target.value);
                    changed("thicknessUm");
                  }}
                />
              )}
            </Field>
          ) : (
            <Field label={words.size}>
              {(props) => (
                <ChipGroup<DamageSize>
                  {...props}
                  label={words.size}
                  options={DAMAGE_SIZES.map((value) => ({
                    value,
                    label: words.sizes[value],
                  }))}
                  value={size}
                  onChange={(value) => {
                    setSize(value);
                    changed("size");
                  }}
                />
              )}
            </Field>
          )}
        </FormGridItem>
        <FormGridItem span={12}>
          <Field label={words.note} error={errors.note}>
            {(props) => (
              <Textarea
                {...props}
                rows={2}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  changed("note");
                }}
              />
            )}
          </Field>
        </FormGridItem>
        {children !== undefined && (
          <FormGridItem span={12}>{children}</FormGridItem>
        )}
      </FormGrid>
    </FormDialog>
  );
};

export { DamageDialog };
export type { DamageStart };
