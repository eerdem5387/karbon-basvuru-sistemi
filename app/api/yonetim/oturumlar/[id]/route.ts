import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { subeVerisiAdIle } from "@/lib/subeler"
import { gunToDate, oturumGuncelleSemasi, zodHata } from "@/lib/yonetim"
import { oturumJson } from "@/lib/yonetim-sinav"
import { basvuruOturumBilgisiniGuncelle, SinavHatasi, sinavTarihiniTazele, siniflariDogrula } from "@/lib/sinav-oturum"

type Ctx = { params: Promise<{ id: string }> }

const gunStr = (d: Date) => d.toISOString().slice(0, 10)

/** Oturumu formda açar/kapatır veya düzenler */
export async function PATCH(request: Request, { params }: Ctx) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit
  const { id } = await params

  const parsed = oturumGuncelleSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })
  const v = parsed.data

  const mevcut = await prisma.oturum.findUnique({ where: { id }, include: { sinav: true } })
  if (!mevcut) return NextResponse.json({ error: "Oturum bulunamadı" }, { status: 404 })

  try {
    if (v.siniflar) {
      siniflariDogrula(subeVerisiAdIle(mevcut.sinav.kurumSube)!.siniflar, mevcut.sinav.siniflar, [
        { ad: v.ad ?? mevcut.ad, siniflar: v.siniflar },
      ])
    }
    const oturum = await prisma.$transaction(async (tx) => {
      const o = await tx.oturum.update({
        where: { id },
        data: { ...v, ...(v.tarih ? { tarih: gunToDate(v.tarih) } : {}) },
        include: { _count: { select: { basvurular: true } } },
      })
      const tarih = gunStr(o.tarih)
      if (o.ad !== mevcut.ad || tarih !== gunStr(mevcut.tarih) || o.saat !== mevcut.saat) {
        await basvuruOturumBilgisiniGuncelle(tx, id, { ad: o.ad, tarih, saat: o.saat })
        await sinavTarihiniTazele(tx, o.sinavId)
      }
      return o
    })
    console.log(`[Yönetim] ${y.deger.email}: "${mevcut.ad}" oturumu güncellendi`, v)
    return NextResponse.json(oturumJson(oturum))
  } catch (e) {
    if (e instanceof SinavHatasi) return NextResponse.json({ error: e.message }, { status: e.status })
    throw e
  }
}

/** Başvurusu olmayan oturumu siler; başvurusu olan oturum yalnızca kapatılabilir */
export async function DELETE(_request: Request, { params }: Ctx) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit
  const { id } = await params

  const oturum = await prisma.oturum.findUnique({
    where: { id },
    include: { _count: { select: { basvurular: true } } },
  })
  if (!oturum) return NextResponse.json({ error: "Oturum bulunamadı" }, { status: 404 })

  if (oturum._count.basvurular > 0) {
    return NextResponse.json(
      {
        error: `Bu oturumu ${oturum._count.basvurular} öğrenci seçti. Silmek yerine kapatın; formda görünmez, başvurular korunur.`,
      },
      { status: 409 }
    )
  }

  await prisma.$transaction(async (tx) => {
    await tx.oturum.delete({ where: { id } })
    await sinavTarihiniTazele(tx, oturum.sinavId)
  })
  console.log(`[Yönetim] ${y.deger.email}: "${oturum.ad}" oturumu silindi`)
  return NextResponse.json({ success: true })
}
