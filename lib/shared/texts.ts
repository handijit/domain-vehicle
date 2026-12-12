import { mergeTexts } from "@handijitcom/app-kit";
import type { TextOverrides } from "@handijitcom/app-kit";

// Every sentence a user reads, in Turkish, in one place. A program passes `texts` to replace any
// of them (app-kit's one text pattern); `{name}` marks a value filled in with app-kit's
// `fillText`.

const VEHICLE_TEXTS = {
  common: {
    saveFailed: "Kayıt kaydedilemedi. İşaretli alanları düzeltin.",
    dateInvalid: "Tarihi gün, ay ve yıl olarak girin.",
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
    modelYear: "Model yılı",
    warnDays: "Uyarı günü",
    notFound:
      "Araç bulunamadı; silinmiş olabilir. Listeyi yenileyip yeniden seçin.",
    objectNotFound:
      "Aracın nesne kaydı bulunamadı; silinmiş olabilir. Listeyi yenileyip yeniden seçin.",
    objectTaken: "Bu nesnenin araç kartı zaten var.",
    objectFixed: "Araç kartının nesnesi değiştirilemez.",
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
