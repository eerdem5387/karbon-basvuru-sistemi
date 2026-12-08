/** Şube kimlikleri (istemci ve sunucuda kullanılabilir; veri içermez). */
export const SUBE_KODLARI = ["rize", "trabzon"] as const
export type SubeKod = (typeof SUBE_KODLARI)[number]

/** Veritabanındaki `kurumSube` değerleri */
export const SUBE_ADLARI = ["Rize", "Trabzon"] as const
export type SubeAd = (typeof SUBE_ADLARI)[number]

export const SUBE_KOD_AD: Record<SubeKod, SubeAd> = { rize: "Rize", trabzon: "Trabzon" }

export function subeAdMi(v: unknown): v is SubeAd {
  return typeof v === "string" && (SUBE_ADLARI as readonly string[]).includes(v)
}

export type SubeVeri = {
  kod: SubeKod
  ad: SubeAd
  il: string
  /** "İl - İlçe - Okul Adı"; boşsa okul adı elle yazılır */
  okullar: readonly string[]
  mahalleler: Record<string, readonly string[]>
  meslekler: readonly string[]
  siniflar: readonly string[]
  /** Başvuru sonrası veliye gösterilen iletişim bilgileri */
  iletisim: SubeIletisim
}

export type SubeIletisim = {
  /** Google Haritalar bağlantısı */
  konum: string
  /** Başında 0 olan 11 haneli numara, örn. "05333984747" */
  telefon: string
  instagram: string
}

/** "05333984747" -> "0533 398 47 47" */
export function telefonEtiketi(tel: string): string {
  const d = tel.replace(/\D/g, "")
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : tel
}

/** Mezun öğrenciler için sınıf değeri; bu seçilince okul listesi yalnızca liselerden oluşur */
export const MEZUN = "Mezun"

/** Okul adı bir lise mi (çok kademeli okullar dahil, örn. "… Anadolu Lisesi, Fen Lisesi ve Ortaokulu") */
export function liseMi(okul: string): boolean {
  return okul.toLocaleLowerCase("tr-TR").includes("lise")
}

/** Sınıfa göre seçilebilecek okullar: mezunlar yalnızca şubenin ilindeki liselerden seçer */
export function sinifOkullari(okullar: readonly string[], sinif: string): readonly string[] {
  return sinif === MEZUN ? okullar.filter(liseMi) : okullar
}

/** Formda veliye gösterilen oturum (veritabanından) */
export type FormOturum = {
  id: string
  /** Örn. "1. Oturum" */
  ad: string
  /** YYYY-MM-DD */
  tarih: string
  saat: string
  /** Bu oturuma başvurabilecek sınıflar; boşsa sınavın tüm sınıfları */
  siniflar: string[]
}

/** Formda veliye gösterilen sınav (veritabanından) */
export type FormSinav = {
  id: string
  ad: string
  /** YYYY-MM-DD */
  tarih: string
  saat: string
  yer: string
  /** Genel tarih metni, örn. "8-9-10 Ocak 2027" (boşsa tarih + saat gösterilir) */
  tarihMetni: string
  siniflar: string[]
  /** Aktif oturumlar (tarih, saate göre). Boşsa oturum seçilmez. */
  oturumlar: FormOturum[]
}

/** "9 Ocak 2027 Cumartesi" */
export function tarihEtiketi(isoGun: string): string {
  const [y, m, d] = isoGun.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
    timeZone: "UTC",
  })
}

export function oturumSinifaUygun(oturum: Pick<FormOturum, "siniflar">, sinif: string): boolean {
  return oturum.siniflar.length === 0 || oturum.siniflar.includes(sinif)
}

/** Sınıfın bu sınavın girebileceği oturumları (sınavın oturumu yoksa boş) */
export function sinifOturumlari(sinav: Pick<FormSinav, "oturumlar">, sinif: string): FormOturum[] {
  return sinav.oturumlar.filter((o) => oturumSinifaUygun(o, sinif))
}

/**
 * Sınıf bu sınava başvurabilir mi: sınavın sınıf listesine uymalı; sınavın oturumu varsa
 * en az bir oturumu o sınıfa açık olmalı.
 */
export function sinavSinifaUygun(sinav: Pick<FormSinav, "siniflar" | "oturumlar">, sinif: string): boolean {
  if (sinav.siniflar.length > 0 && !sinav.siniflar.includes(sinif)) return false
  return sinav.oturumlar.length === 0 || sinifOturumlari(sinav, sinif).length > 0
}

/**
 * Formda gösterilecek sınıflar: şubenin sınıflarından, en az bir aktif sınavın kabul ettiği
 * sınıflar (sınavın sınıf seçimi ve oturum sınıfları dikkate alınır). Aktif sınav yoksa tümü.
 */
export function basvurulabilirSiniflar(
  subeSiniflari: readonly string[],
  sinavlar: Pick<FormSinav, "siniflar" | "oturumlar">[]
): string[] {
  if (sinavlar.length === 0) return [...subeSiniflari]
  return subeSiniflari.filter((sinif) => sinavlar.some((s) => sinavSinifaUygun(s, sinif)))
}

/** "1. Oturum · 9 Ocak 2027 Cumartesi · 09:30" */
export function oturumEtiketi(o: Pick<FormOturum, "ad" | "tarih" | "saat">): string {
  return `${o.ad} · ${tarihEtiketi(o.tarih)} · ${o.saat}`
}
