import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { subeVerisiAdIle } from "@/lib/subeler"
import { benzersizIhlali, gunToDate, sinavGuncelleSemasi, zodHata } from "@/lib/yonetim"
import { oturumlariEsitle, SinavHatasi, sinavTarihiniTazele, siniflariDogrula } from "@/lib/sinav-oturum"
import { sinavInclude, sinavJson } from "@/lib/yonetim-sinav"

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Ctx) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit
  const { id } = await params

  const parsed = sinavGuncelleSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })
  const { oturumlar, ...v } = parsed.data

  const mevcut = await prisma.sinav.findUnique({ where: { id }, include: { oturumlar: true } })
  if (!mevcut) return NextResponse.json({ error: "Sınav bulunamadı" }, { status: 404 })

  const data = {
    ...v,
    ...(v.tarih ? { tarih: gunToDate(v.tarih) } : {}),
    // Geçmişe alınan sınav başvuruya açık kalamaz
    ...(v.arsivde ? { aktif: false } : {}),
  }
  if (data.aktif && (v.arsivde ?? mevcut.arsivde)) {
    return NextResponse.json({ error: "Geçmiş sınavlar başvuruya açılamaz; önce geçmişten çıkarın" }, { status: 400 })
  }

  try {
    if (v.siniflar || oturumlar) {
      const sube = subeVerisiAdIle(mevcut.kurumSube)!
      const oturumSiniflari = oturumlar ?? mevcut.oturumlar.map((o) => ({ ad: o.ad, siniflar: o.siniflar }))
      siniflariDogrula(sube.siniflar, v.siniflar ?? mevcut.siniflar, oturumSiniflari)
    }

    const sinav = await prisma.$transaction(async (tx) => {
      await tx.sinav.update({ where: { id }, data })
      if (oturumlar) {
        await oturumlariEsitle(tx, id, oturumlar)
        await sinavTarihiniTazele(tx, id)
      }
      // Admin filtreleri sınav adına göre çalıştığı için başvurulardaki ad da güncellenir
      if (v.ad && v.ad !== mevcut.ad) {
        await tx.basvuru.updateMany({ where: { sinavId: id }, data: { sinavSecimi: v.ad } })
      }
      return tx.sinav.findUniqueOrThrow({ where: { id }, include: sinavInclude })
    })
    console.log(`[Yönetim] ${y.deger.email}: "${mevcut.ad}" (${mevcut.kurumSube}) güncellendi`)
    return NextResponse.json(sinavJson(sinav))
  } catch (e) {
    if (e instanceof SinavHatasi) return NextResponse.json({ error: e.message }, { status: e.status })
    if (benzersizIhlali(e)) {
      return NextResponse.json({ error: "Bu şubede aynı adda bir sınav zaten var" }, { status: 409 })
    }
    throw e
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit
  const { id } = await params

  const sinav = await prisma.sinav.findUnique({
    where: { id },
    include: { _count: { select: { basvurular: true } } },
  })
  if (!sinav) return NextResponse.json({ error: "Sınav bulunamadı" }, { status: 404 })

  // Başvurusu olan sınav silinmez; başvurular sınavdan kopmasın diye geçmişe alınır
  if (sinav._count.basvurular > 0) {
    return NextResponse.json(
      { error: `Bu sınava ${sinav._count.basvurular} başvuru var. Silmek yerine "Geçmişe al" kullanın.` },
      { status: 409 }
    )
  }

  await prisma.sinav.delete({ where: { id } })
  console.log(`[Yönetim] ${y.deger.email}: "${sinav.ad}" (${sinav.kurumSube}) silindi`)
  return NextResponse.json({ success: true })
}
