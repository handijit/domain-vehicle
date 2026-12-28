import { mergeTexts } from "@handijitcom/app-kit";
import type { TextOverrides } from "@handijitcom/app-kit";

// Every sentence a user reads, in Turkish, in one place. A program passes `texts` to replace any
// of them (app-kit's one text pattern); `{name}` marks a value filled in with app-kit's
// `fillText`.

const VEHICLE_TEXTS = {
  common: {
    saveFailed: "Kayıt kaydedilemedi. İşaretli alanları düzeltin.",
    dateInvalid: "Tarihi gün, ay ve yıl olarak girin.",
    dateYear: "Tarihin yılı {min} ile {max} arasında olmalı. Yılı düzeltin.",
    wholeNumber: "{label} {min} ile {max} arasında bir tam sayı olmalı.",
    versionRequired:
      "Kaydın okunduğu sürüm eksik. Kaydı yeniden açıp değişikliği tekrar yapın.",
  },
  identity: {
    plateRequired: "Plakayı yazın.",
    plateInvalid:
      "Plaka il kodu (01–81), harfler ve rakamlarla yazılmalı; örnek: 34 ABC 123.",
    plateOtherInvalid:
      "Plaka yalnız harf, rakam, boşluk ve tire içerebilir; en çok {max} karakter.",
    plateKindInvalid: "Plaka türü Türk plakası ya da diğer olmalı.",
    vinInvalid:
      "Şasi numarası 17 karakter olmalı; yalnız rakam ve I, O, Q dışındaki büyük harfler.",
  },
  vehicles: {
    typeRequired: "Aracın nesne türünü seçin.",
    makeTooLong: "Marka en çok {max} karakter olabilir.",
    modelTooLong: "Model en çok {max} karakter olabilir.",
    colorTooLong: "Renk en çok {max} karakter olabilir.",
    bodyInvalid: "Kasa tipini listeden seçin.",
    modelYear: "Model yılı",
    warnDays: "Uyarı günü",
    notFound:
      "Araç bulunamadı; silinmiş olabilir. Listeyi yenileyip yeniden seçin.",
    objectNotFound:
      "Aracın nesne kaydı bulunamadı; silinmiş olabilir. Listeyi yenileyip yeniden seçin.",
    objectTaken: "Bu nesnenin araç kartı zaten var.",
    objectFixed: "Araç kartının nesnesi değiştirilemez.",
    plateTaken:
      "{plate} plakası başka bir araçta kayıtlı. Plakayı kontrol edin ya da kayıtlı aracı açın.",
    vinTaken: "Bu şasi no {plate} plakalı araçta kayıtlı.",
    typeName: "Araç",
    plateLabel: "Plaka",
    vinLabel: "Şasi no",
    plateKinds: { tr: "Türk plakası", other: "Diğer (yabancı, resmî)" },
    expiryKinds: {
      inspection: "Muayene",
      traffic_insurance: "Trafik sigortası",
      casco: "Kasko",
    },
    expiryStatuses: {
      expired: "Süresi geçti",
      upcoming: "Yaklaşıyor",
      valid: "Geçerli",
    },
  },
  damage: {
    partRequired: "Bölgeyi seçin.",
    kindRequired: "Hasarın türünü seçin.",
    paintPanelOnly:
      "Boya durumu yalnız gövde parçasına yazılır; cam, far, ayna ve tekerlek için hasar türü seçin.",
    sizeInvalid: "Hasarın boyunu listeden seçin.",
    pointInvalid: "İşaretin yeri okunamadı. Krokide yeniden işaretleyin.",
    noteTooLong: "Açıklama en çok {max} karakter olabilir.",
    sourceInvalid: "Hasarın yazılacağı kayıt eksik. Sayfayı yeniden açın.",
    timeInvalid: "Aracın bakıldığı tarih ve saat okunamadı.",
    paintTaken:
      "Bu parçanın boya durumu burada zaten yazılı. Yazılı olanı düzenleyin.",
    objectNotFound:
      "Araç bulunamadı; silinmiş olabilir. Listeyi yenileyip yeniden seçin.",
    notFound:
      "Hasar kaydı bulunamadı; silinmiş olabilir. Sayfayı yenileyip yeniden deneyin.",
    otherSource:
      "Bu hasar daha önce kaydedilmiş; buradan değiştirilemez ve silinemez. Onarıldıysa aracın sayfasında onarıldı olarak işaretleyin.",
    sourceFinal:
      "Tutanak kesinleşti; hasarları değiştirilemez. Hasar onarıldıysa aracın sayfasında onarıldı olarak işaretleyin.",
    alreadyClosed: "Bu hasar kapatılmış; değiştirilemez.",
    notRepaired: "Bu hasar onarıldı olarak işaretlenmemiş.",
    summary: "{body} krokisi. {count} işaret; ayrıntılar aşağıdaki listede.",
    summaryEmpty: "{body} krokisi. İşaret yok.",
    pickHint: "Hasarlı yere tıklayın ya da listeden bölge seçerek ekleyin.",
    add: "Hasar ekle",
    addTitle: "Hasar ekle",
    editTitle: "Hasarı düzenle",
    save: "Kaydet",
    cancel: "Vazgeç",
    edit: "Düzenle",
    remove: "Sil",
    repair: "Onarıldı",
    editOf: "{sign} numaralı hasarı düzenle: {part}",
    removeOf: "{sign} numaralı hasarı sil: {part}",
    repairOf: "{sign} numaralı hasarı onarıldı olarak işaretle: {part}",
    part: "Bölge",
    partPlaceholder: "Bölge seçin",
    partSearch: "Bölge arayın",
    partNone: "Bu adla bölge yok.",
    kind: "Hasar türü",
    kindPlaceholder: "Tür seçin",
    size: "Boyu",
    thickness: "Boya kalınlığı",
    thicknessHint: "Ölçüldüyse mikron olarak yazın.",
    thicknessValue: "{value} µm",
    note: "Açıklama",
    photoCount: "{count} fotoğraf",
    listEmpty: "Kayıtlı hasar yok.",
    unplaced: "Krokide görünmeyen: {numbers} (aşağıdaki listede).",
    stateNew: "Yeni",
    stateKnown: "Önceki",
    legendNew: "Yeni hasar",
    legendKnown: "Önceden var olan hasar",
    addedTitle: "Yeni hasarlar",
    addedEmpty: "Yeni hasar yok.",
    keptTitle: "Önceden var olan hasarlar",
    keptEmpty: "Önceden var olan hasar yok.",
    closedTitle: "Bu arada kapanan hasarlar",
    bodies: {
      sedan: "Sedan",
      hatchback: "Hatchback",
      suv: "SUV",
      van: "Panelvan ve minibüs",
      pickup: "Kamyonet",
    },
    views: {
      left: "Sol taraf",
      right: "Sağ taraf",
      front: "Ön",
      top: "Üst",
      rear: "Arka",
    },
    parts: {
      front_bumper: "Ön tampon",
      hood: "Motor kaputu",
      roof: "Tavan",
      trunk_lid: "Bagaj kapağı",
      rear_bumper: "Arka tampon",
      left_front_fender: "Sol ön çamurluk",
      left_front_door: "Sol ön kapı",
      left_rear_door: "Sol arka kapı",
      left_rear_fender: "Sol arka çamurluk",
      right_front_fender: "Sağ ön çamurluk",
      right_front_door: "Sağ ön kapı",
      right_rear_door: "Sağ arka kapı",
      right_rear_fender: "Sağ arka çamurluk",
      windscreen: "Ön cam",
      rear_window: "Arka cam",
      left_windows: "Sol yan camlar",
      right_windows: "Sağ yan camlar",
      left_mirror: "Sol ayna",
      right_mirror: "Sağ ayna",
      left_headlight: "Sol far",
      right_headlight: "Sağ far",
      left_taillight: "Sol stop lambası",
      right_taillight: "Sağ stop lambası",
      left_front_wheel: "Sol ön tekerlek",
      left_rear_wheel: "Sol arka tekerlek",
      right_front_wheel: "Sağ ön tekerlek",
      right_rear_wheel: "Sağ arka tekerlek",
      interior: "İç mekân",
      underbody: "Araç altı",
    },
    /** The words a body has of its own for a part. */
    bodyParts: {
      sedan: {},
      hatchback: {},
      suv: {},
      van: {
        trunk_lid: "Arka kapı",
        left_rear_door: "Sol yan kapı",
        left_rear_fender: "Sol arka yan panel",
        right_rear_door: "Sağ yan kapı",
        right_rear_fender: "Sağ arka yan panel",
      },
      pickup: {
        trunk_lid: "Kasa kapağı",
        left_rear_fender: "Kasa sol yanı",
        right_rear_fender: "Kasa sağ yanı",
      },
    },
    kinds: {
      scratched: "Çizik",
      dented: "Ezik",
      cracked: "Çatlak",
      broken: "Kırık",
      missing: "Eksik",
      original: "Orijinal",
      local_painted: "Lokal boyalı",
      painted: "Boyalı",
      replaced: "Değişen",
    },
    paintLetters: {
      original: "O",
      local_painted: "L",
      painted: "B",
      replaced: "D",
    },
    sizes: {
      small: "2 cm’ye kadar",
      medium: "2–10 cm",
      large: "10 cm’den büyük",
    },
  },
};

/** Every sentence of the module (`VEHICLE_TEXTS`'s shape). */
type VehicleTexts = typeof VEHICLE_TEXTS;

/** A program's words over `VEHICLE_TEXTS`, at any depth. */
type VehicleTextOverrides = TextOverrides<VehicleTexts>;

/** The defaults with a program's words laid over them. */
const mergeVehicleTexts = (overrides?: VehicleTextOverrides): VehicleTexts =>
  mergeTexts(VEHICLE_TEXTS, overrides);

export { mergeVehicleTexts, VEHICLE_TEXTS };
export type { VehicleTextOverrides, VehicleTexts };
