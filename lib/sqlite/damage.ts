import { isId, isInstant } from "@handijitcom/data";
import type { Row } from "@handijitcom/data";
import type { ObjectId } from "@handijitcom/domain-asset";

import {
  checkDamage,
  invalidFields,
  isPaintKind,
  PAINT_KINDS,
} from "@handijitcom/domain-vehicle";
import type {
  DamageComparison,
  DamageListInput,
  DamageMark,
  DamageMarkId,
  DamageMarkInput,
  DamageMoment,
  DamagePartCode,
  DamageRecordInput,
  DamageSize,
  DamageTarget,
  MarkKind,
  Ref,
  SketchView,
} from "@handijitcom/domain-vehicle";

import type { Internals, Issues } from "./context";

/** The damage and paint marks (`createVehicleService(...).damage`). */
type DamagePart = {
  /**
   * Writes one mark on a record: a new one, or a change of one written on that same record. A
   * panel has one paint state at a time, so a new one closes the panel's earlier state. Two
   * damages may share a spot. Answers the mark's id.
   */
  readonly save: (target: DamageTarget, mark: DamageMarkInput) => DamageMarkId;
  /**
   * Writes a wizard step at once, all or nothing: the marks taken off again, then the marks given.
   * A field to correct is named `marks.<index>.<field>`. Answers the marks' ids in their order.
   */
  readonly record: (input: DamageRecordInput) => DamageMarkId[];
  /**
   * Takes off a mark written on `source` by mistake (soft delete). A mark of an earlier record is
   * refused: a damage that is gone was repaired. A paint state it had replaced is back.
   */
  readonly remove: (source: Ref, id: DamageMarkId, version: number) => void;
  /** Closes a damage or a paint state as repaired, now; the records before keep it. */
  readonly repair: (id: DamageMarkId, version: number, note?: string) => void;
  /** Takes back a `repair`. */
  readonly reopen: (id: DamageMarkId, version: number) => void;
  /** A mark; null when there is none (any more). */
  readonly get: (id: DamageMarkId) => DamageMark | null;
  /** A vehicle's marks, the oldest first. */
  readonly list: (input: DamageListInput) => DamageMark[];
  /** What the vehicle had at two looks: a rental's delivery and its return. */
  readonly compare: (
    objectId: ObjectId,
    from: DamageMoment,
    to: DamageMoment
  ) => DamageComparison;
};

const REF_TYPE = /^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_]*$/;

const PAINT_LIST = PAINT_KINDS.map((kind) => `'${kind}'`).join(", ");

const toMark = (row: Row): DamageMark => {
  const closedAt = row.closed_at as string | null;
  return {
    id: row.id as DamageMarkId,
    version: row.version as number,
    objectId: row.object_id as ObjectId,
    source: { type: row.source_type as string, id: row.source_id as string },
    partCode: row.part_code as DamagePartCode,
    kind: row.kind as MarkKind,
    size: row.size as DamageSize | null,
    thicknessUm: row.thickness_um as number | null,
    point:
      row.point_view === null
        ? null
        : {
            view: row.point_view as SketchView,
            x: row.point_x as number,
            y: row.point_y as number,
          },
    note: row.note as string,
    foundAt: row.found_at as string,
    closedAt,
    closedBy:
      closedAt === null
        ? null
        : row.replaced_by_id === null
          ? "repair"
          : "later_state",
    closeNote: row.close_note as string,
  };
};

const isSame = (a: Ref, b: Ref): boolean => a.type === b.type && a.id === b.id;

/**
 * True when the vehicle had the mark at a look: found on that record or by that time, and not
 * closed by then. A mark of the record itself counts whatever hour it was written with.
 */
const wasThere = (mark: DamageMark, { source, at }: DamageMoment): boolean =>
  (isSame(mark.source, source) || mark.foundAt <= at) &&
  (mark.closedAt === null || mark.closedAt > at);

const createDamage = (x: Internals): DamagePart => {
  const words = x.texts.damage;
  const store = x.damageMarks;

  const live = (id: DamageMarkId): DamageMark =>
    toMark(store.get(id) ?? x.fail("damage.notFound"));

  /** The record marks are written on, checked: a whole reference, still open to changes. */
  const openSource = (source: Ref): void => {
    if (!REF_TYPE.test(source.type) || !isId(source.id))
      throw invalidFields(
        [{ field: "source", message: words.sourceInvalid }],
        words.sourceInvalid
      );
    if (x.isDamageFinal(source)) x.fail("damage.sourceFinal");
  };

  /** A mark that may be changed or taken off from `source`. */
  const ownMark = (source: Ref, id: DamageMarkId): DamageMark => {
    const mark = live(id);
    if (!isSame(mark.source, source)) x.fail("damage.otherSource");
    if (mark.closedAt !== null) x.fail("damage.alreadyClosed");
    return mark;
  };

  /** The paint states a mark had closed are the panels' states again. */
  const release = (id: DamageMarkId): void => {
    for (const row of x.all<Row>(
      "SELECT * FROM vehicle_damage_mark WHERE replaced_by_id = ? AND deleted_at IS NULL",
      id
    ))
      store.update(row.id as string, row.version as number, {
        closed_at: null,
        replaced_by_id: null,
      });
  };

  const openPaints = (objectId: ObjectId, partCode: string): DamageMark[] =>
    x
      .all<Row>(
        `SELECT * FROM vehicle_damage_mark WHERE object_id = ? AND part_code = ? AND kind IN (${PAINT_LIST})
          AND closed_at IS NULL AND deleted_at IS NULL`,
        objectId,
        partCode
      )
      .map(toMark);

  const later = (a: string, b: string): string => (a > b ? a : b);

  const write = (
    { objectId, source, foundAt }: DamageTarget,
    input: DamageMarkInput
  ): DamageMarkId => {
    const { item, issues: found } = checkDamage(input, x.texts);
    const issues: Issues = [...found];
    if (foundAt !== undefined && !isInstant(foundAt))
      issues.push({ field: "foundAt", message: words.timeInvalid });
    x.refuseAll(issues);
    const stored = input.id === null ? null : ownMark(source, input.id);
    const version = stored === null ? 0 : x.versionOf(input.version);
    if (x.asset.objects.get(objectId) === null)
      x.fail("damage.objectNotFound", "objectId");
    // Its panel's earlier state comes back first: the change may move the mark or its kind.
    if (stored !== null) release(stored.id);
    const isPaint = isPaintKind(item.kind);
    const earlier = isPaint
      ? openPaints(objectId, item.partCode).filter(
          ({ id }) => id !== stored?.id
        )
      : [];
    if (earlier.some((mark) => isSame(mark.source, source)))
      x.refuseAll([{ field: "partCode", message: words.paintTaken }]);
    const at = foundAt ?? stored?.foundAt ?? x.data.now();
    const columns = {
      object_id: objectId,
      source_type: source.type,
      source_id: source.id,
      part_code: item.partCode,
      kind: item.kind,
      size: item.size,
      thickness_um: item.thicknessUm,
      point_view: item.point?.view ?? null,
      point_x: item.point?.x ?? null,
      point_y: item.point?.y ?? null,
      note: item.note,
      found_at: at,
    };
    const row =
      stored === null
        ? store.insert({ ...columns, close_note: "" })
        : store.update(stored.id, version, columns);
    const id = row.id as DamageMarkId;
    for (const mark of earlier)
      store.update(mark.id, mark.version, {
        closed_at: later(at, mark.foundAt),
        replaced_by_id: id,
      });
    return id;
  };

  const takeOff = (source: Ref, id: DamageMarkId, version: number): void => {
    ownMark(source, id);
    store.remove(id, version);
    release(id);
  };

  const save: DamagePart["save"] = (target, mark) =>
    x.data.transaction(() => {
      openSource(target.source);
      return write(target, mark);
    });

  const record: DamagePart["record"] = ({ marks, removed = [], ...target }) =>
    x.data.transaction(() => {
      openSource(target.source);
      const issues: Issues = marks.flatMap((mark, index) =>
        checkDamage(mark, x.texts).issues.map(({ field, message }) => ({
          field: `marks.${index}.${field}`,
          message,
        }))
      );
      x.refuseAll(issues);
      for (const { id, version } of removed)
        takeOff(target.source, id, version);
      return marks.map((mark) => write(target, mark));
    });

  const remove: DamagePart["remove"] = (source, id, version) =>
    x.data.transaction(() => {
      openSource(source);
      takeOff(source, id, version);
    });

  const repair: DamagePart["repair"] = (id, version, note = "") =>
    x.data.transaction(() => {
      const mark = live(id);
      if (mark.closedAt !== null) x.fail("damage.alreadyClosed");
      const { item, issues } = checkDamage({ ...mark, note }, x.texts);
      x.refuseAll(issues);
      store.update(id, version, {
        closed_at: later(x.data.now(), mark.foundAt),
        close_note: item.note,
      });
    });

  const reopen: DamagePart["reopen"] = (id, version) =>
    x.data.transaction(() => {
      const mark = live(id);
      if (mark.closedBy !== "repair") x.fail("damage.notRepaired");
      // The panel was given a new state since: that one stands.
      if (
        isPaintKind(mark.kind) &&
        openPaints(mark.objectId, mark.partCode).length > 0
      )
        x.refuseAll([{ field: "partCode", message: words.paintTaken }]);
      store.update(id, version, { closed_at: null, close_note: "" });
    });

  const get: DamagePart["get"] = (id) => {
    const row = store.get(id);
    return row === undefined ? null : toMark(row);
  };

  const all = (objectId: ObjectId): DamageMark[] =>
    x
      .all<Row>(
        `SELECT * FROM vehicle_damage_mark WHERE object_id = ? AND deleted_at IS NULL
          ORDER BY found_at, created_at, id`,
        objectId
      )
      .map(toMark);

  const list: DamagePart["list"] = ({ objectId, asOf, withClosed = false }) =>
    all(objectId).filter((mark) =>
      asOf === undefined
        ? withClosed || mark.closedAt === null
        : wasThere(mark, asOf)
    );

  const compare: DamagePart["compare"] = (objectId, from, to) => {
    const marks = all(objectId);
    // The second look's own marks are never the first's, even when both carry the same time.
    const before = (mark: DamageMark): boolean =>
      !isSame(mark.source, to.source) && wasThere(mark, from);
    const after = (mark: DamageMark): boolean => wasThere(mark, to);
    return {
      kept: marks.filter((mark) => before(mark) && after(mark)),
      added: marks.filter((mark) => !before(mark) && after(mark)),
      closed: marks.filter((mark) => before(mark) && !after(mark)),
    };
  };

  return { save, record, remove, repair, reopen, get, list, compare };
};

export { createDamage };
export type { DamagePart };
