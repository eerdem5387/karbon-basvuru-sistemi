import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { yetkiliSube } from "@/lib/yetki"

/** Şube adminlerinin filtre ve sayım için kullandığı, kendi şubesine ait sınav listesi */
export async function GET(request: Request) {
  const y = await yetkiliSube(request)
  if (!y.ok) return y.yanit

  const sinavlar = await prisma.sinav.findMany({
    where: { kurumSube: y.deger.kurumSube },
    orderBy: [{ arsivde: "asc" }, { tarih: "asc" }, { saat: "asc" }],
    select: { id: true, ad: true, tarih: true, saat: true, aktif: true, arsivde: true },
  })
  return NextResponse.json(
    sinavlar.map((s) => ({ ...s, tarih: s.tarih.toISOString().slice(0, 10) })),
    { headers: { "Cache-Control": "no-store" } }
  )
}
