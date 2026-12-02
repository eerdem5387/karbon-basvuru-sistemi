import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { subeVerisiAdIle } from "@/lib/subeler"
import { subeAdMi } from "@/lib/subeler/tanim"
import { gunToDate, sinavOlusturSemasi, zodHata } from "@/lib/yonetim"
import { sinavInclude, sinavJson } from "@/lib/yonetim-sinav"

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

export async function POST(request: Request) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit

  const parsed = sinavOlusturSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })
  const v = parsed.data

  // Sınıflar yalnızca o şubenin kendi sınıf listesinden seçilebilir
  const sube = subeVerisiAdIle(v.kurumSube)!
  const gecersiz = v.siniflar.filter((s) => !sube.siniflar.includes(s))
  if (gecersiz.length) {
    return NextResponse.json({ error: `Geçersiz sınıf: ${gecersiz.join(", ")}` }, { status: 400 })
  }

  try {
    const sinav = await prisma.sinav.create({
      data: { ...v, tarih: gunToDate(v.tarih) },
      include: sinavInclude,
    })
    console.log(`[Yönetim] ${y.deger.email}: ${v.kurumSube} için "${v.ad}" sınavı oluşturuldu`)
    return NextResponse.json(sinavJson(sinav), { status: 201 })
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && e.code === "P2002") {
      return NextResponse.json({ error: "Bu şubede aynı adda bir sınav zaten var" }, { status: 409 })
    }
    throw e
  }
}
