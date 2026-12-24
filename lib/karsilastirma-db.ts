import { prisma } from "@/lib/prisma"
import { basvuruSubeEslesir, subeWhere } from "@/lib/admin-basvuru-filter"
import { subeVerisiAdIle } from "@/lib/subeler"
import type { KarsilastirmaYaniti, OkulSinif, SinavDurumu, SinavIstatistik } from "@/lib/karsilastirma"

const ESKI_SISTEM = "Eski sistem kayıtları"
const OKUL_SAYISI = 10

const istanbulGunu = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" })
const trSirala = (a: string, b: string) => a.localeCompare(b, "tr", { numeric: true })

/** "Rize - Merkez - Rize Anadolu Lisesi" -> { ad: "Rize Anadolu Lisesi", ilce: "Merkez" } */
const okulParcala = (okul: string) => {
  const p = okul.split(" - ")
  return p.length >= 3 ? { ad: p.slice(2).join(" - "), ilce: p[1] } : { ad: okul, ilce: "" }
}
const okulAdi = (okul: string) => okulParcala(okul).ad

type Sayac = Map<string, number>
const arttir = (m: Sayac, k: string) => m.set(k, (m.get(k) ?? 0) + 1)
const coktanAza = (m: Sayac) => [...m.entries()].sort((a, b) => b[1] - a[1] || trSirala(a[0], b[0]))

/**
 * Şubenin tüm sınavları (güncel, geçmiş ve eski sistem) için başvuru istatistikleri.
 * Elle arşive alınan başvurular da sayılır; yalnızca `arsivlenen` alanında ayrıca belirtilir.
 */
export async function subeKarsilastirmasi(kurumSube: string): Promise<KarsilastirmaYaniti> {
  const [sinavlar, satirlar] = await Promise.all([
    prisma.sinav.findMany({
      where: { kurumSube },
      select: { id: true, ad: true, tarih: true, tarihMetni: true, aktif: true, arsivde: true },
    }),
    prisma.basvuru.findMany({
      where: subeWhere(kurumSube),
      select: {
        kurumSube: true,
        okul: true,
        ogrenciTc: true,
        ogrenciSinifi: true,
        adresIlce: true,
        oturum: true,
        sinavId: true,
        sinavSecimi: true,
        arsivlendi: true,
        createdAt: true,
      },
    }),
  ])
  const basvurular = satirlar.filter((b) => basvuruSubeEslesir(b, kurumSube))

  type Grup = {
    ad: string
    durum: SinavDurumu
    tarih: string | null
    tarihMetni: string
    toplam: number
    arsivlenen: number
    siniflar: Sayac
    oturumlar: Sayac
    ilceler: Sayac
    okullar: Sayac
    gunluk: Sayac
    ilk: Date | null
    son: Date | null
    tcler: Set<string>
    okulSinif: Map<string, OkulSinif>
  }
  const yeniGrup = (ad: string, durum: SinavDurumu, tarih: string | null, tarihMetni: string): Grup => ({
    ad,
    durum,
    tarih,
    tarihMetni,
    toplam: 0,
    arsivlenen: 0,
    siniflar: new Map(),
    oturumlar: new Map(),
    ilceler: new Map(),
    okullar: new Map(),
    gunluk: new Map(),
    ilk: null,
    son: null,
    tcler: new Set(),
    okulSinif: new Map(),
  })

  const gruplar = new Map<string, Grup>()
  for (const s of sinavlar) {
    const durum: SinavDurumu = s.arsivde ? "gecmis" : s.aktif ? "acik" : "kapali"
    gruplar.set(s.id, yeniGrup(s.ad, durum, s.tarih.toISOString().slice(0, 10), s.tarihMetni))
  }

  for (const b of basvurular) {
    let anahtar = b.sinavId && gruplar.has(b.sinavId) ? b.sinavId : null
    if (!anahtar) {
      const ad = b.sinavSecimi?.trim() || ESKI_SISTEM
      anahtar = `eski:${ad}`
      if (!gruplar.has(anahtar)) gruplar.set(anahtar, yeniGrup(ad, "eski", null, ""))
    }
    const g = gruplar.get(anahtar)!
    g.toplam++
    if (b.arsivlendi) g.arsivlenen++
    arttir(g.siniflar, b.ogrenciSinifi?.trim() || "Belirtilmedi")
    const oturum = b.oturum?.split(" · ")[0]?.trim()
    if (oturum) arttir(g.oturumlar, oturum)
    arttir(g.ilceler, b.adresIlce?.trim() || "Belirtilmedi")
    if (b.okul?.trim()) {
      const okul = b.okul.trim()
      arttir(g.okullar, okulAdi(okul))
      const os = g.okulSinif.get(okul) ?? { anahtar: okul, ...okulParcala(okul), siniflar: {}, gunluk: [], toplam: 0 }
      const sinif = b.ogrenciSinifi?.trim() || "Belirtilmedi"
      os.siniflar[sinif] = (os.siniflar[sinif] ?? 0) + 1
      os.toplam++
      const gun = istanbulGunu(b.createdAt)
      const gunKaydi = os.gunluk.find((x) => x[0] === gun && x[1] === sinif)
      if (gunKaydi) gunKaydi[2]++
      else os.gunluk.push([gun, sinif, 1])
      g.okulSinif.set(okul, os)
    }
    arttir(g.gunluk, istanbulGunu(b.createdAt))
    if (!g.ilk || b.createdAt < g.ilk) g.ilk = b.createdAt
    if (!g.son || b.createdAt > g.son) g.son = b.createdAt
    if (b.ogrenciTc) g.tcler.add(b.ogrenciTc)
  }

  const sinifSirasi = subeVerisiAdIle(kurumSube)?.siniflar ?? []
  const sinifIndeks = (s: string) => {
    const i = sinifSirasi.indexOf(s)
    return i === -1 ? sinifSirasi.length : i
  }

  const liste = [...gruplar.entries()]
  const sonuc: SinavIstatistik[] = liste.map(([anahtar, g]) => {
    const ortak: Record<string, number> = {}
    for (const [digerAnahtar, d] of liste) {
      if (digerAnahtar === anahtar) continue
      let n = 0
      for (const tc of g.tcler) if (d.tcler.has(tc)) n++
      if (n > 0) ortak[digerAnahtar] = n
    }
    return {
      anahtar,
      ad: g.ad,
      durum: g.durum,
      tarih: g.tarih,
      tarihMetni: g.tarihMetni,
      toplam: g.toplam,
      arsivlenen: g.arsivlenen,
      siniflar: [...g.siniflar.entries()].sort((a, b) => sinifIndeks(a[0]) - sinifIndeks(b[0]) || trSirala(a[0], b[0])),
      oturumlar: [...g.oturumlar.entries()].sort((a, b) => trSirala(a[0], b[0])),
      ilceler: coktanAza(g.ilceler),
      okullar: coktanAza(g.okullar).slice(0, OKUL_SAYISI),
      gunluk: [...g.gunluk.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      ilkBasvuru: g.ilk?.toISOString() ?? null,
      sonBasvuru: g.son?.toISOString() ?? null,
      ortak,
      okulSinif: [...g.okulSinif.values()],
    }
  })

  // Yeniden eskiye: sınav günü (yoksa son başvuru) — eski sistem kayıtları en sonda
  const siraTarihi = (s: SinavIstatistik) => s.tarih ?? s.sonBasvuru?.slice(0, 10) ?? ""
  sonuc.sort(
    (a, b) =>
      Number(a.durum === "eski") - Number(b.durum === "eski") || siraTarihi(b).localeCompare(siraTarihi(a)) || trSirala(a.ad, b.ad)
  )

  return { sube: kurumSube, bugun: istanbulGunu(new Date()), sinavlar: sonuc }
}
