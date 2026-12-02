import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { benzersizIhlali, gunToDate, oturumOlusturSemasi, zodHata } from "@/lib/yonetim"
import { oturumJson } from "@/lib/yonetim-sinav"

type Ctx = { params: Promise<{ id: string }> }

const AYNI_OTURUM = "Bu sınavda aynı gün ve saatte bir oturum zaten var"

/** Sınava yeni oturum ekler */
export async function POST(request: Request, { params }: Ctx) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit
  const { id } = await params

  const parsed = oturumOlusturSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })
  const v = parsed.data

  const sinav = await prisma.sinav.findUnique({ where: { id }, select: { id: true, ad: true, kurumSube: true } })
  if (!sinav) return NextResponse.json({ error: "Sınav bulunamadı" }, { status: 404 })

  try {
    const oturum = await prisma.oturum.create({
      data: { ...v, tarih: gunToDate(v.tarih), sinavId: id },
      include: { _count: { select: { basvurular: true } } },
    })
    console.log(`[Yönetim] ${y.deger.email}: "${sinav.ad}" (${sinav.kurumSube}) için "${v.ad}" oturumu eklendi`)
    return NextResponse.json(oturumJson(oturum), { status: 201 })
  } catch (e) {
    if (benzersizIhlali(e)) return NextResponse.json({ error: AYNI_OTURUM }, { status: 409 })
    throw e
  }
}
