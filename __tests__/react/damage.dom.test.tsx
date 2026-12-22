import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { UiProvider } from "@handijitcom/ui";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";

import type { DamageMark, DamageMarkId } from "../../lib/index";
import {
  DamageComparisonView,
  DamageEditor,
  DamageList,
  DamageSketch,
  draftsOf,
  VehicleTextsProvider,
} from "../../lib/react";
import type { DamageDraft, DamageEditorProps } from "../../lib/react";
import { violationsInBothThemes } from "../support/dom";

const stored = (id: string, rest: Partial<DamageMark> = {}): DamageMark => ({
  id: id as DamageMarkId,
  version: 2,
  objectId: "o" as DamageMark["objectId"],
  source: { type: "trip.handover", id: "h" },
  partCode: "rear_bumper",
  kind: "dented",
  size: "medium",
  thicknessUm: null,
  point: null,
  note: "Park yerinde",
  foundAt: "2026-11-10T07:00:00.000Z",
  closedAt: null,
  closedBy: null,
  closeNote: "",
  ...rest,
});

const openEditor = (props: Partial<DamageEditorProps> = {}) => {
  const latest: { value: readonly DamageDraft[] } = {
    value: props.value ?? [],
  };
  const Page = () => {
    const [value, setValue] = useState(latest.value);
    latest.value = value;
    return (
      // A program's shell names the dialog's close button.
      <UiProvider labels={{ close: "Kapat" }}>
        <DamageEditor
          body="sedan"
          {...props}
          value={value}
          onChange={setValue}
        />
      </UiProvider>
    );
  };
  const view = render(<Page />);
  return { ...view, latest };
};

const dialog = () => screen.getByRole("dialog");
const submit = async () => {
  await act(async () => {
    fireEvent.click(within(dialog()).getByRole("button", { name: "Kaydet" }));
  });
};
const press = (container: HTMLElement, view: string, part: string) => {
  const svg = container.querySelector(`.hd-damage__view--${view} svg`)!;
  svg.getBoundingClientRect = () =>
    ({ left: 10, top: 20, width: 210, height: 85 }) as DOMRect;
  // The middle of the left front door on a drawing shown at half its size.
  fireEvent.click(svg.querySelector(`[data-part="${part}"]`)!, {
    clientX: 10 + 177 / 2,
    clientY: 20 + 103.5 / 2,
  });
};
const choosePart = (name: string) => {
  fireEvent.click(within(dialog()).getByRole("combobox", { name: /Bölge/ }));
  fireEvent.click(screen.getByRole("option", { name }));
};

describe("DamageEditor", () => {
  test("a pressed part opens the form with it; the mark keeps the spot", async () => {
    const { container, latest } = openEditor({ known: [stored("k1")] });
    press(container, "left", "left_front_door");
    expect(within(dialog()).getByRole("combobox").textContent).toContain(
      "Sol ön kapı"
    );
    fireEvent.click(screen.getByRole("radio", { name: "Çizik" }));
    fireEvent.click(screen.getByRole("radio", { name: "2–10 cm" }));
    fireEvent.change(screen.getByLabelText("Açıklama"), {
      target: { value: "Kapı kolunun altı" },
    });
    await submit();
    expect(latest.value).toEqual([
      {
        key: expect.any(String),
        id: null,
        partCode: "left_front_door",
        kind: "scratched",
        size: "medium",
        thicknessUm: null,
        point: { view: "left", x: 500, y: 500 },
        note: "Kapı kolunun altı",
      },
    ]);
    // The earlier damage is 1, the new one 2, filled.
    const added = container.querySelector(".hd-damage__marker--new")!;
    expect(added.textContent).toBe("2");
    expect(
      screen.getByRole("img", { name: /^Sedan krokisi\. 2 işaret/ })
    ).toBeTruthy();
  });

  test("the button and the list of parts do the same without the drawing", async () => {
    const { latest } = openEditor();
    expect(screen.getByText("Kayıtlı hasar yok.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hasar ekle" }));
    await submit();
    expect(latest.value).toEqual([]);
    expect(screen.getByText("Bölgeyi seçin.")).toBeTruthy();
    expect(screen.getByText("Hasarın türünü seçin.")).toBeTruthy();
    choosePart("İç mekân");
    expect(screen.queryByText("Bölgeyi seçin.")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Kırık" }));
    await submit();
    expect(latest.value).toMatchObject([
      { partCode: "interior", kind: "broken", point: null },
    ]);
    expect(
      screen.getByText("Krokide görünmeyen: 1 (aşağıdaki listede).")
    ).toBeTruthy();
  });

  test("a line of the drawing that is no part does nothing; a read-only one opens nothing", () => {
    const { container, unmount } = openEditor();
    fireEvent.click(container.querySelector(".hd-damage__shape--still")!);
    expect(screen.queryByRole("dialog")).toBeNull();
    unmount();
    const again = openEditor({
      isReadOnly: true,
      value: draftsOf([stored("k1")]),
    });
    press(again.container, "left", "left_front_door");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("a mark is changed in place, loses its spot with its part, and is taken off", async () => {
    const spot = { view: "rear", x: 200, y: 300 } as const;
    const { latest } = openEditor({
      value: draftsOf([
        stored("d1", { point: spot }),
        stored("d2", { partCode: "hood" }),
      ]),
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "1 numaralı hasarı düzenle: Arka tampon",
      })
    );
    fireEvent.click(screen.getByRole("radio", { name: "Çatlak" }));
    await submit();
    expect(latest.value[0]).toMatchObject({
      key: "d1",
      id: "d1",
      version: 2,
      kind: "cracked",
      point: spot,
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "1 numaralı hasarı düzenle: Arka tampon",
      })
    );
    choosePart("Bagaj kapağı");
    await submit();
    expect(latest.value[0]).toMatchObject({
      partCode: "trunk_lid",
      point: null,
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "1 numaralı hasarı sil: Bagaj kapağı",
      })
    );
    expect(latest.value.map(({ key }) => key)).toEqual(["d2"]);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Hasar ekle" })
    );
  });

  test("an earlier damage is only repaired, and only where the page allows it", () => {
    const onRepair = vi.fn();
    const known = [stored("k1")];
    const { unmount } = openEditor({ known });
    expect(screen.queryByRole("button", { name: /arka tampon/i })).toBeNull();
    unmount();
    openEditor({ known, onRepair });
    fireEvent.click(
      screen.getByRole("button", {
        name: "1 numaralı hasarı onarıldı olarak işaretle: Arka tampon",
      })
    );
    expect(onRepair).toHaveBeenCalledWith(known[0]);
  });

  test("paint states: on panels only, with a thickness, one a panel", async () => {
    const { container, latest } = openEditor({ withPaint: true });
    const kinds = () => {
      fireEvent.click(screen.getByRole("combobox", { name: /Hasar türü/ }));
      return screen.getAllByRole("option").map((option) => option.textContent);
    };
    press(container, "left", "left_front_door");
    expect(kinds()).toContain("Boyalı");
    fireEvent.click(screen.getByRole("option", { name: "Boyalı" }));
    fireEvent.change(screen.getByLabelText("Boya kalınlığı"), {
      target: { value: "ince" },
    });
    await submit();
    expect(screen.getByText(/0 ile 2000 arasında/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Boya kalınlığı"), {
      target: { value: "240" },
    });
    await submit();
    expect(latest.value).toMatchObject([
      { kind: "painted", thicknessUm: 240, point: null },
    ]);
    expect(container.querySelector(".hd-damage__letter")!.textContent).toBe(
      "B"
    );
    expect(screen.getByText("Boyalı · 240 µm")).toBeTruthy();
    // A second state of the same panel is refused where it is typed.
    press(container, "left", "left_front_door");
    kinds();
    fireEvent.click(screen.getByRole("option", { name: "Orijinal" }));
    await submit();
    expect(screen.getByText(/zaten yazılı/)).toBeTruthy();
    choosePart("Ön cam");
    expect(kinds()).toEqual(["Çizik", "Ezik", "Çatlak", "Kırık", "Eksik"]);
  });

  test("a stored paint state opens with its thickness; an unmeasured one shows its letter", () => {
    const { container } = openEditor({
      withPaint: true,
      value: draftsOf([
        stored("p1", { partCode: "hood", kind: "painted", thicknessUm: 180 }),
        stored("p2", { partCode: "roof", kind: "original" }),
      ]),
    });
    expect(
      [...container.querySelectorAll(".hd-damage__letter")].map(
        (letter) => letter.textContent
      )
    ).toEqual(["B", "O"]);
    fireEvent.click(
      screen.getByRole("button", { name: /hasarı düzenle: Motor kaputu/ })
    );
    expect(
      (screen.getByLabelText("Boya kalınlığı") as HTMLInputElement).value
    ).toBe("180");
  });

  test("photos: the form has their field by the mark's key, the line their count", () => {
    const keys: string[] = [];
    openEditor({
      known: [stored("k1")],
      value: draftsOf([stored("d1")]),
      photoCount: (key) => (key === "k1" ? 3 : 0),
      renderPhotos: (key) => {
        keys.push(key);
        return <span>Fotoğraf alanı</span>;
      },
    });
    expect(screen.getAllByText(/fotoğraf$/)).toHaveLength(1);
    expect(screen.getByText("3 fotoğraf")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /2 numaralı.*düzenle/ })
    );
    expect(screen.getByText("Fotoğraf alanı")).toBeTruthy();
    expect(new Set(keys)).toEqual(new Set(["d1"]));
  });

  test("closing the form leaves the marks as they were", async () => {
    const { latest } = openEditor();
    fireEvent.click(screen.getByRole("button", { name: "Hasar ekle" }));
    fireEvent.click(within(dialog()).getByRole("button", { name: "Vazgeç" }));
    await waitFor(() => {
      expect(screen.queryByTestId("damage-dialog")).toBeNull();
    });
    expect(latest.value).toEqual([]);
  });

  test("has no accessibility violation in either theme", async () => {
    openEditor({ known: [stored("k1")], value: draftsOf([stored("d1")]) });
    expect(await violationsInBothThemes()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Hasar ekle" }));
    expect(await violationsInBothThemes()).toEqual([]);
  });
});

describe("DamageComparisonView", () => {
  test("lists the new damages first, then the earlier and the closed ones", () => {
    const { container } = render(
      <DamageComparisonView
        body="van"
        comparison={{
          added: [stored("n", { partCode: "hood" })],
          kept: [stored("k")],
          closed: [stored("c", { partCode: "roof" })],
        }}
      />
    );
    expect(
      screen.getAllByRole("heading").map((heading) => heading.textContent)
    ).toEqual([
      "Yeni hasarlar",
      "Önceden var olan hasarlar",
      "Bu arada kapanan hasarlar",
    ]);
    const lists = screen.getAllByRole("list");
    expect(within(lists[0]!).getByText("1")).toBeTruthy();
    expect(within(lists[1]!).getByText("2")).toBeTruthy();
    // A closed damage is not on the drawing, so it has no number.
    expect(lists[2]!.textContent).toBe("TavanEzik · 2–10 cmPark yerinde");
    expect(container.querySelectorAll(".hd-damage__marker")).toHaveLength(2);
  });

  test("says when there is nothing new or old", () => {
    render(
      <DamageComparisonView
        body={null}
        comparison={{ added: [], kept: [], closed: [] }}
      />
    );
    expect(screen.getByText("Yeni hasar yok.")).toBeTruthy();
    expect(screen.getByText("Önceden var olan hasar yok.")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Sedan krokisi. İşaret yok." })
    ).toBeTruthy();
  });
});

test("a number moved aside is led to its spot, and the program's words are used", () => {
  const point = { view: "left", x: 500, y: 500 } as const;
  const marks = [
    { ...stored("a", { partCode: "left_front_door", point, note: "" }) },
    { ...stored("b", { partCode: "left_front_door", point, note: "" }) },
  ];
  const { container } = render(
    <VehicleTextsProvider texts={{ damage: { views: { left: "Sol yan" } } }}>
      <DamageSketch body="sedan" marks={marks} />
      <DamageList body="sedan" marks={marks} />
    </VehicleTextsProvider>
  );
  expect(container.querySelectorAll(".hd-damage__lead")).toHaveLength(1);
  expect(screen.getByText("Sol yan")).toBeTruthy();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
});
