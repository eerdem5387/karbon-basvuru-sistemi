import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { subeVerisiAdIle } from "@/lib/subeler"
import { subeAdMi } from "@/lib/subeler/tanim"
import { benzersizIhlali, gunToDate, sinavOlusturSemasi, zodHata } from "@/lib/yonetim"
import { sinavInclude, sinavJson } from "@/lib/yonetim-sinav"
import { ilkOturum, SinavHatasi, siniflariDogrula } from "@/lib/sinav-oturum"

/** Tüm sınavlar (isteğe bağlı ?sube=Rize|Trabzon) */
export async function GET(request: Request) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit

  const sube = new URL(request.url).searchParams.get("sube")
  const sinavlar = await prisma.sinav.findMany({
    where: subeAdMi(sube) ? { kurumSube: sube } : undefined,
    orderBy: [{ arsivde: "asc" }, { tarih: "asc" }, { saat: "asc" }],
    include: sinavInclude,
  })
  return NextResponse.json(sinavlar.map(sinavJson), { headers: { "Cache-Control": "no-store" } })
}

/** Sınavı oturumlarıyla birlikte oluşturur */
export async function POST(request: Request) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit

  const parsed = sinavOlusturSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })
  const { oturumlar, ...v } = parsed.data

  try {
    siniflariDogrula(subeVerisiAdIle(v.kurumSube)!.siniflar, v.siniflar, oturumlar)
    // Oturum varsa sınavın günü/saati ilk oturumdur (sıralama ve eski görünümler için)
    const ilk = oturumlar.length ? ilkOturum(oturumlar) : { tarih: v.tarih!, saat: v.saat! }

    const sinav = await prisma.sinav.create({
      data: {
        ...v,
        tarih: gunToDate(ilk.tarih),
        saat: ilk.saat,
        oturumlar: {
          create: oturumlar.map((o) => ({
            ad: o.ad,
            tarih: gunToDate(o.tarih),
            saat: o.saat,
            siniflar: o.siniflar,
            aktif: o.aktif,
          })),
        },
      },
      include: sinavInclude,
    })
    console.log(`[Yönetim] ${y.deger.email}: ${v.kurumSube} için "${v.ad}" sınavı ${oturumlar.length} oturumla oluşturuldu`)
    return NextResponse.json(sinavJson(sinav), { status: 201 })
  } catch (e) {
    if (e instanceof SinavHatasi) return NextResponse.json({ error: e.message }, { status: e.status })
    if (benzersizIhlali(e)) {
      return NextResponse.json({ error: "Bu şubede aynı adda bir sınav zaten var" }, { status: 409 })
    }
    throw e
  }
}
