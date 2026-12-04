import type { Oturum, Sinav } from "@prisma/client"

export type YonetimOturum = {
  id: string
  ad: string
  tarih: string
  saat: string
  siniflar: string[]
  aktif: boolean
  basvuruSayisi: number
}

export type YonetimSinav = {
  id: string
  kurumSube: string
  ad: string
  tarih: string
  saat: string
  yer: string
  tarihMetni: string
  siniflar: string[]
  aktif: boolean
  arsivde: boolean
  basvuruSayisi: number
  oturumlar: YonetimOturum[]
}

type OturumSayili = Oturum & { _count: { basvurular: number } }

/** Prisma sorgularında kullanılacak include: başvuru sayısı ve oturumlar */
export const sinavInclude = {
  _count: { select: { basvurular: true } },
  oturumlar: {
    orderBy: [{ tarih: "asc" as const }, { saat: "asc" as const }],
    include: { _count: { select: { basvurular: true } } },
  },
}

export function oturumJson(o: OturumSayili): YonetimOturum {
  return {
    id: o.id,
    ad: o.ad,
    tarih: o.tarih.toISOString().slice(0, 10),
    saat: o.saat,
    siniflar: o.siniflar,
    aktif: o.aktif,
    basvuruSayisi: o._count.basvurular,
  }
}

export function sinavJson(s: Sinav & { _count: { basvurular: number }; oturumlar: OturumSayili[] }): YonetimSinav {
  return {
    id: s.id,
    kurumSube: s.kurumSube,
    ad: s.ad,
    tarih: s.tarih.toISOString().slice(0, 10),
    saat: s.saat,
    yer: s.yer,
    tarihMetni: s.tarihMetni,
    siniflar: s.siniflar,
    aktif: s.aktif,
    arsivde: s.arsivde,
    basvuruSayisi: s._count.basvurular,
    oturumlar: s.oturumlar.map(oturumJson),
  }
}
