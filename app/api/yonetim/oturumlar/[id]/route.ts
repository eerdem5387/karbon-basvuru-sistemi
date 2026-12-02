import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { oturumEtiketi, tarihEtiketi } from "@/lib/subeler/tanim"
import { benzersizIhlali, gunToDate, oturumGuncelleSemasi, zodHata } from "@/lib/yonetim"
import { oturumJson } from "@/lib/yonetim-sinav"

type Ctx = { params: Promise<{ id: string }> }

const gunStr = (d: Date) => d.toISOString().slice(0, 10)

/** Oturumu düzenler (ad, gün, saat) veya formda açar/kapatır */
export async function PATCH(request: Request, { params }: Ctx) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit
  const { id } = await params

  const parsed = oturumGuncelleSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })
  const v = parsed.data

  const mevcut = await prisma.oturum.findUnique({ where: { id } })
  if (!mevcut) return NextResponse.json({ error: "Oturum bulunamadı" }, { status: 404 })

  try {
    const oturum = await prisma.$transaction(async (tx) => {
      const o = await tx.oturum.update({
        where: { id },
        data: { ...v, ...(v.tarih ? { tarih: gunToDate(v.tarih) } : {}) },
        include: { _count: { select: { basvurular: true } } },
      })
      // Başvurulardaki oturum etiketi ve sınav günü de güncel kalsın (admin listesi ve Excel bunları kullanır)
      const tarih = gunStr(o.tarih)
      if (o.ad !== mevcut.ad || tarih !== gunStr(mevcut.tarih) || o.saat !== mevcut.saat) {
        await tx.basvuru.updateMany({
          where: { oturumId: id },
          data: { oturum: oturumEtiketi({ ad: o.ad, tarih, saat: o.saat }), sinavGunu: `${tarihEtiketi(tarih)} ${o.saat}` },
        })
      }
      return o
    })
    console.log(`[Yönetim] ${y.deger.email}: "${mevcut.ad}" oturumu güncellendi`, v)
    return NextResponse.json(oturumJson(oturum))
  } catch (e) {
    if (benzersizIhlali(e)) {
      return NextResponse.json({ error: "Bu sınavda aynı gün ve saatte bir oturum zaten var" }, { status: 409 })
    }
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

  await prisma.oturum.delete({ where: { id } })
  console.log(`[Yönetim] ${y.deger.email}: "${oturum.ad}" oturumu silindi`)
  return NextResponse.json({ success: true })
}
