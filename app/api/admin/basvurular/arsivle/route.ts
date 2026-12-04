import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { yetkiliSube } from "@/lib/yetki"
import { subeWhere } from "@/lib/admin-basvuru-filter"

const bodySchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "En az bir başvuru seçmelisiniz").max(5000),
  /** true: arşivden ana listeye geri al */
  geriAl: z.boolean().optional().default(false),
})

export async function POST(request: Request) {
  try {
    const y = await yetkiliSube(request)
    if (!y.ok) return y.yanit
    const { kurumSube } = y.deger

    const json = await request.json().catch(() => null)
    const parsed = bodySchema.safeParse(json)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten().fieldErrors.ids?.[0] || "Geçersiz istek" },
        { status: 400 }
      )
    }

    const result = await prisma.basvuru.updateMany({
      where: {
        AND: [{ id: { in: parsed.data.ids } }, { arsivlendi: parsed.data.geriAl }, subeWhere(kurumSube)],
      },
      data: { arsivlendi: !parsed.data.geriAl },
    })

    return NextResponse.json({
      success: true,
      arsivlenen: result.count,
      istenen: parsed.data.ids.length,
    })
  } catch (error) {
    console.error("Arşivleme hatası:", error)
    return NextResponse.json({ error: "Arşivleme sırasında bir hata oluştu" }, { status: 500 })
  }
}
