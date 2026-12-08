import { z } from "zod"
import { tcKimlikValidator } from "@/lib/validations"
import { MEZUN, liseMi, oturumSinifaUygun, sinavSinifaUygun, type FormSinav, type SubeVeri } from "@/lib/subeler/tanim"

/** İstemciye gönderilen form yapılandırması: yalnızca tek bir şubenin verisi */
export type FormYapilandirma = Omit<SubeVeri, "mahalleler"> & {
  mahalleler: Record<string, readonly string[]>
  sinavlar: FormSinav[]
}

// ---------------------------------------------------------------------------
// Giriş biçimlendiricileri (istemci tarafında yazarken uygulanır)
// ---------------------------------------------------------------------------

/**
 * Ad / soyad alanı: yalnızca harf ve tek boşluk; her kelimenin ilk harfi büyük,
 * kalan harfleri küçük (Türkçe kurallarına göre: i → İ, I → ı).
 * Yazım sırasında sondaki tek boşluk korunur ki ikinci ad yazılabilsin.
 */
export function formatIsim(raw: string): string {
  const cleaned = raw
    .replace(/[^A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû\s]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^\s/, "")

  return cleaned
    .split(" ")
    .map((word) =>
      word
        ? word.charAt(0).toLocaleUpperCase("tr-TR") + word.slice(1).toLocaleLowerCase("tr-TR")
        : word
    )
    .join(" ")
    .slice(0, 50)
}

/** Telefon: yalnızca rakam, ilk rakam 5, en fazla 10 hane. Başa yazılan 0 / +90 atılır. */
export function formatTelefon(raw: string): string {
  let digits = raw.replace(/\D/g, "")
  if (digits.startsWith("90") && digits.length > 10) digits = digits.slice(2)
  digits = digits.replace(/^0+/, "")
  if (digits && digits[0] !== "5") return ""
  return digits.slice(0, 10)
}

/** TC: yalnızca rakam, ilk rakam 0 olamaz, en fazla 11 hane. */
export function formatTc(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+/, "").slice(0, 11)
}

// ---------------------------------------------------------------------------
// Şema (istemci ve sunucu aynı şemayı, aynı şube verisiyle kurar)
// ---------------------------------------------------------------------------
const ISIM_REGEX = /^[A-ZÇĞİÖŞÜÂÎÛ][a-zçğıöşüâîû]+(?: [A-ZÇĞİÖŞÜÂÎÛ][a-zçğıöşüâîû]+)*$/

const isim = (etiket: string) =>
  z
    .string({ error: `${etiket} zorunludur` })
    .trim()
    .min(1, `${etiket} zorunludur`)
    .min(2, `${etiket} en az 2 harf olmalıdır`)
    .max(50, `${etiket} en fazla 50 karakter olabilir`)
    .regex(ISIM_REGEX, `${etiket} yalnızca harf içermeli; ilk harf büyük, diğerleri küçük olmalıdır`)

const telefon = (etiket: string) =>
  z
    .string({ error: `${etiket} zorunludur` })
    .min(1, `${etiket} zorunludur`)
    .regex(/^5\d{9}$/, `${etiket} 5 ile başlayan 10 haneli olmalıdır (örn. 5331231212)`)

const listeden = (liste: readonly string[], mesaj: string) =>
  z
    .string({ error: mesaj })
    .min(1, mesaj)
    .refine((v) => liste.includes(v), mesaj)

export function basvuruSemasi(
  yap: Pick<FormYapilandirma, "okullar" | "siniflar" | "meslekler" | "mahalleler" | "sinavlar">
) {
  const okul =
    yap.okullar.length > 0
      ? listeden(yap.okullar, "Lütfen listeden okul seçiniz")
      : z
          .string({ error: "Okul adı zorunludur" })
          .trim()
          .min(1, "Okul adı zorunludur")
          .min(5, "Lütfen okulun tam adını yazınız")
          .max(150, "Okul adı en fazla 150 karakter olabilir")

  return z
    .object({
      ogrenciAd: isim("Öğrenci adı"),
      ogrenciSoyad: isim("Öğrenci soyadı"),
      ogrenciTc: z
        .string({ error: "TC Kimlik No zorunludur" })
        .min(1, "TC Kimlik No zorunludur")
        .regex(/^\d{11}$/, "TC Kimlik No 11 haneli olmalıdır")
        .refine(tcKimlikValidator, "Geçersiz TC Kimlik No, lütfen kontrol ediniz"),
      okul,
      ogrenciSinifi: listeden(yap.siniflar, "Lütfen sınıf seçiniz"),
      sinavId: listeden(
        yap.sinavlar.map((s) => s.id),
        "Lütfen katılmak istediğiniz sınavı seçiniz"
      ),
      /** Sınavın aktif oturumu yoksa boş kalır (superRefine kontrol eder) */
      oturumId: z.string().default(""),

      anneAd: isim("Anne adı"),
      anneSoyad: isim("Anne soyadı"),
      anneMeslek: listeden(yap.meslekler, "Lütfen anne mesleğini listeden seçiniz"),
      anneCepTel: telefon("Anne telefon numarası"),

      babaAd: isim("Baba adı"),
      babaSoyad: isim("Baba soyadı"),
      babaMeslek: listeden(yap.meslekler, "Lütfen baba mesleğini listeden seçiniz"),
      babaCepTel: telefon("Baba telefon numarası"),

      adresIlce: listeden(Object.keys(yap.mahalleler), "Lütfen ilçe seçiniz"),
      adresMahalle: z.string({ error: "Lütfen mahalle seçiniz" }).min(1, "Lütfen mahalle seçiniz"),
      adresDetay: z
        .string({ error: "Adres detayı zorunludur" })
        .trim()
        .min(1, "Adres detayı zorunludur")
        .min(10, "Lütfen sokak, bina ve daire bilgisini de yazınız (en az 10 karakter)")
        .max(250, "Adres detayı en fazla 250 karakter olabilir"),

      kvkkOnay: z.literal(true, { error: "KVKK aydınlatma metnini onaylamanız gerekmektedir" }),
    })
    .superRefine((data, ctx) => {
      if (data.ogrenciSinifi === MEZUN && yap.okullar.length > 0 && data.okul && !liseMi(data.okul)) {
        ctx.addIssue({ code: "custom", path: ["okul"], message: "Mezun öğrenciler için mezun olduğu liseyi seçiniz" })
      }
      const mahalleler = yap.mahalleler[data.adresIlce]
      if (mahalleler && data.adresMahalle && !mahalleler.includes(data.adresMahalle)) {
        ctx.addIssue({
          code: "custom",
          path: ["adresMahalle"],
          message: "Seçilen mahalle bu ilçeye ait değil, lütfen yeniden seçiniz",
        })
      }
      const sinav = yap.sinavlar.find((s) => s.id === data.sinavId)
      if (sinav && data.ogrenciSinifi && !sinavSinifaUygun(sinav, data.ogrenciSinifi)) {
        ctx.addIssue({
          code: "custom",
          path: ["sinavId"],
          message: "Seçilen sınav bu sınıf düzeyi için açık değil, lütfen başka bir sınav seçiniz",
        })
      }
      if (sinav && sinav.oturumlar.length > 0) {
        if (!data.oturumId) {
          ctx.addIssue({ code: "custom", path: ["oturumId"], message: "Lütfen katılmak istediğiniz sınav oturumunu seçiniz" })
        } else {
          const oturum = sinav.oturumlar.find((o) => o.id === data.oturumId)
          if (!oturum) {
            ctx.addIssue({
              code: "custom",
              path: ["oturumId"],
              message: "Seçilen oturum artık başvuruya açık değil, lütfen başka bir oturum seçiniz",
            })
          } else if (data.ogrenciSinifi && !oturumSinifaUygun(oturum, data.ogrenciSinifi)) {
            ctx.addIssue({
              code: "custom",
              path: ["oturumId"],
              message: "Seçilen oturum bu sınıf düzeyi için açık değil, lütfen başka bir oturum seçiniz",
            })
          }
        }
      } else if (sinav && data.oturumId) {
        ctx.addIssue({ code: "custom", path: ["oturumId"], message: "Bu sınav için oturum seçilmez" })
      }
    })
}

export type BasvuruFormData = z.infer<ReturnType<typeof basvuruSemasi>>

export const ALAN_ETIKETLERI: Record<string, string> = {
  ogrenciAd: "Öğrenci Adı",
  ogrenciSoyad: "Öğrenci Soyadı",
  ogrenciTc: "Öğrenci TC Kimlik No",
  okul: "Okuduğu Okul",
  ogrenciSinifi: "Sınıfı",
  sinavId: "Sınav",
  oturumId: "Sınav Oturumu",
  anneAd: "Anne Adı",
  anneSoyad: "Anne Soyadı",
  anneMeslek: "Anne Mesleği",
  anneCepTel: "Anne Telefon",
  babaAd: "Baba Adı",
  babaSoyad: "Baba Soyadı",
  babaMeslek: "Baba Mesleği",
  babaCepTel: "Baba Telefon",
  adresIlce: "İlçe",
  adresMahalle: "Mahalle",
  adresDetay: "Adres Detayı",
  kvkkOnay: "KVKK Onayı",
}
