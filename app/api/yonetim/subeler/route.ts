import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { SUBE_ADLARI } from "@/lib/subeler/tanim"
import { subeBasvurulari } from "@/lib/admin-basvuru-db"
import { subeVerisiAdIle } from "@/lib/subeler"
import { subeAdSemasi, zodHata } from "@/lib/yonetim"

/** Her şubenin form durumu ve özet sayıları */
export async function GET() {
  const y = await superAdmin()
  if (!y.ok) return y.yanit

  const ayarlar = await prisma.subeAyar.findMany()
  const subeler = await Promise.all(
    SUBE_ADLARI.map(async (ad) => {
      const [aktifSinav, toplamSinav, anaListe] = await Promise.all([
        prisma.sinav.count({ where: { kurumSube: ad, aktif: true, arsivde: false } }),
        prisma.sinav.count({ where: { kurumSube: ad, arsivde: false } }),
        subeBasvurulari(ad, "ana"),
      ])
      const formAktif = ayarlar.find((a) => a.kurumSube === ad)?.basvuruAktif ?? false
      const veri = subeVerisiAdIle(ad)!
      return {
        kurumSube: ad,
        kod: veri.kod,
        siniflar: veri.siniflar,
        formAktif,
        aktifSinav,
        toplamSinav,
        basvuruSayisi: anaListe.length,
        basvuruAcik: formAktif && aktifSinav > 0,
      }
    })
  )
  return NextResponse.json(subeler, { headers: { "Cache-Control": "no-store" } })
}

const patchSemasi = z.object({ kurumSube: subeAdSemasi, basvuruAktif: z.boolean() })

/** Şubenin başvuru formunu aç / kapat */
export async function PATCH(request: Request) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit

  const parsed = patchSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })

  const { kurumSube, basvuruAktif } = parsed.data
  const ayar = await prisma.subeAyar.upsert({
    where: { kurumSube },
    create: { kurumSube, basvuruAktif },
    update: { basvuruAktif },
  })
  console.log(`[Yönetim] ${y.deger.email}: ${kurumSube} formu ${basvuruAktif ? "AÇILDI" : "KAPATILDI"}`)
  return NextResponse.json(ayar)
}
