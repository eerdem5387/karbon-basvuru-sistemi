import { prisma } from "@/lib/prisma"
import { SUBE_KOD_AD, type FormSinav, type SubeAd, type SubeKod } from "@/lib/subeler/tanim"

export type SubeDurum = {
  kod: SubeKod
  ad: SubeAd
  /** Süper admin formu açtı mı */
  formAktif: boolean
  /** Başvuruya açık sınavlar (aktif, arşivde değil), tarihe göre sıralı */
  sinavlar: FormSinav[]
  /** Form gerçekten başvuru alıyor mu: form açık VE en az bir aktif sınav var */
  basvuruAcik: boolean
}

function gunStr(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export async function subeDurumu(kod: SubeKod): Promise<SubeDurum> {
  const ad = SUBE_KOD_AD[kod]
  const [ayar, sinavlar] = await Promise.all([
    prisma.subeAyar.findUnique({ where: { kurumSube: ad } }),
    prisma.sinav.findMany({
      where: { kurumSube: ad, aktif: true, arsivde: false },
      orderBy: [{ tarih: "asc" }, { saat: "asc" }],
      include: { oturumlar: { where: { aktif: true }, orderBy: [{ tarih: "asc" }, { saat: "asc" }] } },
    }),
  ])
  const formAktif = ayar?.basvuruAktif ?? false
  const formSinavlar: FormSinav[] = sinavlar.map((s) => ({
    id: s.id,
    ad: s.ad,
    tarih: gunStr(s.tarih),
    saat: s.saat,
    yer: s.yer,
    tarihMetni: s.tarihMetni,
    siniflar: s.siniflar,
    oturumlar: s.oturumlar.map((o) => ({
      id: o.id,
      ad: o.ad,
      tarih: gunStr(o.tarih),
      saat: o.saat,
      siniflar: o.siniflar,
    })),
  }))
  return {
    kod,
    ad,
    formAktif,
    sinavlar: formSinavlar,
    basvuruAcik: formAktif && formSinavlar.length > 0,
  }
}
