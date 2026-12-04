import { z } from "zod"
import { SUBE_ADLARI } from "@/lib/subeler/tanim"

export const subeAdSemasi = z.enum(SUBE_ADLARI, { error: "Geçersiz şube" })

const gun = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tarih YYYY-AA-GG biçiminde olmalıdır")
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "Geçersiz tarih")

const saat = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Saat SS:DD biçiminde olmalıdır (örn. 09:30)")

const oturumAdi = z.string().trim().min(2, "Oturum adı en az 2 karakter olmalıdır").max(60)

/** Sınav penceresindeki bir oturum satırı (id varsa mevcut oturum güncellenir) */
export const sinavOturumSemasi = z.object({
  id: z.string().min(1).optional(),
  ad: oturumAdi,
  tarih: gun,
  saat,
  siniflar: z.array(z.string()).default([]),
  aktif: z.boolean().default(true),
})
export type SinavOturumGirdi = z.infer<typeof sinavOturumSemasi>

const oturumListesi = z
  .array(sinavOturumSemasi)
  .max(50, "En fazla 50 oturum eklenebilir")
  .superRefine((liste, ctx) => {
    const adlar = new Set<string>()
    liste.forEach((o, i) => {
      const anahtar = o.ad.toLocaleLowerCase("tr-TR")
      if (adlar.has(anahtar)) {
        ctx.addIssue({ code: "custom", path: [i, "ad"], message: `"${o.ad}" adında iki oturum var; oturum adları farklı olmalıdır` })
      }
      adlar.add(anahtar)
    })
  })

const tarihMetni = z.string().trim().max(100, "Genel tarih en fazla 100 karakter olabilir")

export const sinavOlusturSemasi = z
  .object({
    kurumSube: subeAdSemasi,
    ad: z.string().trim().min(3, "Sınav adı en az 3 karakter olmalıdır").max(100),
    /** Oturum yoksa zorunlu; oturum varsa ilk oturumdan hesaplanır */
    tarih: gun.optional(),
    saat: saat.optional(),
    tarihMetni: tarihMetni.default(""),
    yer: z.string().trim().max(200).default(""),
    siniflar: z.array(z.string()).default([]),
    aktif: z.boolean().default(false),
    oturumlar: oturumListesi.default([]),
  })
  .refine((v) => v.oturumlar.length > 0 || (!!v.tarih && !!v.saat), {
    path: ["oturumlar"],
    message: "En az bir oturum ekleyiniz",
  })

export const sinavGuncelleSemasi = z
  .object({
    ad: z.string().trim().min(3, "Sınav adı en az 3 karakter olmalıdır").max(100),
    tarih: gun,
    saat,
    tarihMetni,
    yer: z.string().trim().max(200),
    siniflar: z.array(z.string()),
    aktif: z.boolean(),
    arsivde: z.boolean(),
    /** Verilirse sınavın oturumları bu listeyle eşitlenir */
    oturumlar: oturumListesi,
  })
  .partial()

/** Panelde tek bir oturumu açma/kapama veya düzenleme */
export const oturumGuncelleSemasi = z
  .object({ ad: oturumAdi, tarih: gun, saat, siniflar: z.array(z.string()), aktif: z.boolean() })
  .partial()

export function benzersizIhlali(e: unknown): boolean {
  return !!e && typeof e === "object" && "code" in e && e.code === "P2002"
}

export const adminOlusturSemasi = z
  .object({
    email: z.string().trim().toLowerCase().email("Geçerli bir e-posta giriniz"),
    name: z.string().trim().min(2, "Ad en az 2 karakter olmalıdır").max(100),
    password: z.string().min(8, "Şifre en az 8 karakter olmalıdır").max(200),
    rol: z.enum(["SUPER_ADMIN", "SUBE_ADMIN"]),
    kurumSube: subeAdSemasi.nullable().optional(),
  })
  .refine((v) => v.rol === "SUPER_ADMIN" || !!v.kurumSube, {
    path: ["kurumSube"],
    message: "Şube admini için şube seçiniz",
  })

export const adminGuncelleSemasi = z
  .object({
    name: z.string().trim().min(2).max(100),
    password: z.string().min(8, "Şifre en az 8 karakter olmalıdır").max(200),
    rol: z.enum(["SUPER_ADMIN", "SUBE_ADMIN"]),
    kurumSube: subeAdSemasi.nullable(),
  })
  .partial()

export function zodHata(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Geçersiz istek"
}

export function gunToDate(v: string): Date {
  return new Date(`${v}T00:00:00Z`)
}
