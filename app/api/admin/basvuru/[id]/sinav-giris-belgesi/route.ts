import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { yetkiliSube } from "@/lib/yetki"
import { subeWhere } from "@/lib/admin-basvuru-filter"

const alan = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))

const bodySchema = z.object({
  sinavSaati: alan,
  siraNumarasi: alan,
  oturum: alan,
  sinavSalonu: alan,
  sinavAdresi: alan,
  sinavTarihi: alan,
  digerNotlar: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
})

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const y = await yetkiliSube(request)
    if (!y.ok) return y.yanit
    const { kurumSube } = y.deger

    const { id } = await params

    const json = await request.json().catch(() => null)
    const parsed = bodySchema.safeParse(json)
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 })
    }

    // Sadece adminin kendi şubesindeki başvuru güncellenebilir
    const result = await prisma.basvuru.updateMany({
      where: { AND: [{ id }, subeWhere(kurumSube)] },
      data: parsed.data,
    })

    if (result.count === 0) {
      return NextResponse.json({ error: "Başvuru bulunamadı" }, { status: 404 })
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    console.error("Sınav giriş belgesi güncelleme hatası:", error)
    return NextResponse.json({ error: "Güncelleme başarısız" }, { status: 500 })
  }
}
