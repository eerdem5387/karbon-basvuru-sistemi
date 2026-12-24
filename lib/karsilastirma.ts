/**
 * Sınav karşılaştırması: istemci ve sunucuda ortak tipler ve hesaplar (veritabanı içermez).
 */

/** acik: başvuruya açık · kapali: güncel ama form kapalı · gecmis: geçmişe alınmış · eski: eski sistemden (sınav kaydı yok) */
export type SinavDurumu = "acik" | "kapali" | "gecmis" | "eski"

export type SinavIstatistik = {
  /** Sınav kimliği; eski sistem kayıtları için "eski:<ad>" */
  anahtar: string
  ad: string
  durum: SinavDurumu
  /** Sınav günü (YYYY-MM-DD); eski sistem kayıtlarında yok */
  tarih: string | null
  tarihMetni: string
  toplam: number
  /** Toplamın içinde, elle arşive alınanlar */
  arsivlenen: number
  /** [sınıf, sayı] — şubenin sınıf sırasına göre */
  siniflar: [string, number][]
  /** [oturum adı, sayı] */
  oturumlar: [string, number][]
  /** [ilçe, sayı] — çoktan aza */
  ilceler: [string, number][]
  /** [okul adı, sayı] — en çok başvuru gelen okullar */
  okullar: [string, number][]
  /** [gün (YYYY-MM-DD, İstanbul), sayı] — eskiden yeniye */
  gunluk: [string, number][]
  ilkBasvuru: string | null
  sonBasvuru: string | null
  /** Diğer sınavın anahtarı -> iki sınava da başvuran öğrenci (TC) sayısı */
  ortak: Record<string, number>
  /** Okul bazında sınıf dağılımı (tüm okullar) */
  okulSinif: OkulSinif[]
}

export type OkulSinif = {
  /** Kayıttaki okul değeri ("İl - İlçe - Okul Adı" ya da elle yazılmış ad) */
  anahtar: string
  ad: string
  ilce: string
  /** sınıf -> başvuru sayısı */
  siniflar: Record<string, number>
  /** [gün (YYYY-MM-DD, İstanbul), sınıf, sayı] */
  gunluk: [string, string, number][]
  toplam: number
}

/** Birden çok sınavın okul × sınıf dağılımını birleştirir */
export function okulSinifBirlestir(listeler: OkulSinif[][]): OkulSinif[] {
  const m = new Map<string, OkulSinif>()
  for (const liste of listeler) {
    for (const o of liste) {
      const k = m.get(o.anahtar) ?? { ...o, siniflar: {}, gunluk: [], toplam: 0 }
      for (const [sinif, n] of Object.entries(o.siniflar)) k.siniflar[sinif] = (k.siniflar[sinif] ?? 0) + n
      k.gunluk.push(...o.gunluk)
      k.toplam += o.toplam
      m.set(o.anahtar, k)
    }
  }
  return [...m.values()]
}

export type KarsilastirmaYaniti = {
  sube: string
  /** Bugün (YYYY-MM-DD, İstanbul) */
  bugun: string
  /** Yeniden eskiye */
  sinavlar: SinavIstatistik[]
}

export const DURUM_ETIKET: Record<SinavDurumu, string> = {
  acik: "Başvuruya açık",
  kapali: "Başvuru kapalı",
  gecmis: "Geçmiş sınav",
  eski: "Eski sistem",
}

export const guncelMi = (s: Pick<SinavIstatistik, "durum">) => s.durum === "acik" || s.durum === "kapali"

const GUN_MS = 86_400_000
const gunSayisi = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / GUN_MS

/** a gününden b gününe kaç gün var (b - a) */
export function gunFarki(a: string, b: string): number {
  return Math.round(gunSayisi(b) - gunSayisi(a))
}

/** Sınav gününe kalan gün (sınav günü 0, geçmişse negatif); tarihi yoksa null */
export function kalanGun(s: Pick<SinavIstatistik, "tarih">, bugun: string): number | null {
  return s.tarih ? gunFarki(bugun, s.tarih) : null
}

/**
 * Sınavdan en az `gunKala` gün önce yapılmış başvuru sayısı, yani sınav takviminde aynı noktada
 * kaç başvuru olduğu. Sınav tarihi yoksa null.
 */
export function ayniNoktadaSayi(s: Pick<SinavIstatistik, "tarih" | "gunluk">, gunKala: number): number | null {
  if (!s.tarih) return null
  let n = 0
  for (const [gun, sayi] of s.gunluk) if (gunFarki(gun, s.tarih) >= gunKala) n += sayi
  return n
}

/**
 * Sınavdan önceki son `gunSayisi` gün için birikimli başvuru eğrisi.
 * Dizinin i. elemanı: sınava (gunSayisi - i) gün kala toplam başvuru. Son eleman sınav günü (0).
 */
export function birikimliEgri(s: Pick<SinavIstatistik, "tarih" | "gunluk">, gunSayisi: number): number[] | null {
  if (!s.tarih) return null
  const gunlukKala = new Map<number, number>()
  let oncesi = 0
  for (const [gun, sayi] of s.gunluk) {
    const kala = gunFarki(gun, s.tarih)
    if (kala > gunSayisi) oncesi += sayi
    else gunlukKala.set(kala, (gunlukKala.get(kala) ?? 0) + sayi)
  }
  const egri: number[] = []
  let t = oncesi
  for (let kala = gunSayisi; kala >= 0; kala--) {
    t += gunlukKala.get(kala) ?? 0
    egri.push(t)
  }
  return egri
}

/** Yüzde değişim (önceki 0 ise null) */
export function yuzdeDegisim(simdi: number, once: number): number | null {
  if (once === 0) return null
  return Math.round(((simdi - once) / once) * 100)
}

/**
 * Varsayılan karşılaştırma: en çok başvurusu olan güncel sınav ile en yeni geçmiş sınav.
 * Güncel sınav yoksa en yeni iki sınav.
 */
export function varsayilanCift(sinavlar: SinavIstatistik[]): { a?: SinavIstatistik; b?: SinavIstatistik } {
  const guncel = sinavlar.filter(guncelMi).sort((x, y) => y.toplam - x.toplam)
  const gecmis = sinavlar.filter((s) => !guncelMi(s))
  const a = guncel[0] ?? sinavlar[0]
  const b = gecmis.find((s) => s !== a) ?? sinavlar.find((s) => s !== a)
  return { a, b }
}
