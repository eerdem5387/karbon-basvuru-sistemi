/** Rize şubesi güncel (aktif) sınav tanımları — başvuru kapalı; liste boş */
export type RizeSinavTanim = {
  metin: string
  tarih: string
  saat: string
  yer: string
  siniflar: readonly string[]
}

/** Aktif sınav yok — yeni başvuru alınmıyor */
export const rizeAktifSinavlar: readonly RizeSinavTanim[] = [] as const

export const rizeSinavSecenekleri = rizeAktifSinavlar.map((s) => s.metin)

const aktifMetinSet = new Set<string>(rizeSinavSecenekleri)

export function isAktifRizeSinav(metin: string | null | undefined): boolean {
  if (!metin?.trim()) return false
  return aktifMetinSet.has(metin.trim())
}

export function getRizeSinavByMetin(metin: string | null | undefined): RizeSinavTanim | undefined {
  if (!metin?.trim()) return undefined
  return rizeAktifSinavlar.find((s) => s.metin === metin.trim())
}

export function getSiniflarForRizeSinav(metin: string | null | undefined): string[] {
  const sinav = getRizeSinavByMetin(metin)
  return sinav ? [...sinav.siniflar] : []
}

/** Eski / güncel olmayan sınav başvuruları (Rize yedek sayfası) */
export function isYedekRizeBasvuru(sinavSecimi: string | null | undefined): boolean {
  return !isAktifRizeSinav(sinavSecimi)
}
