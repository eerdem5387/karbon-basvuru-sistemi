import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { adminOlusturSemasi, zodHata } from "@/lib/yonetim"

const adminSelect = {
  id: true,
  email: true,
  name: true,
  rol: true,
  kurumSube: true,
  createdAt: true,
} as const

export async function GET() {
  const y = await superAdmin()
  if (!y.ok) return y.yanit

  const adminler = await prisma.admin.findMany({
    select: adminSelect,
    orderBy: [{ rol: "desc" }, { kurumSube: "asc" }, { name: "asc" }],
  })
  return NextResponse.json(adminler, { headers: { "Cache-Control": "no-store" } })
}

export async function POST(request: Request) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit

  const parsed = adminOlusturSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })
  const v = parsed.data

  const varMi = await prisma.admin.findFirst({
    where: { email: { equals: v.email, mode: "insensitive" } },
    select: { id: true },
  })
  if (varMi) return NextResponse.json({ error: "Bu e-posta ile bir yönetici zaten var" }, { status: 409 })

  const admin = await prisma.admin.create({
    data: {
      email: v.email,
      name: v.name,
      password: await bcrypt.hash(v.password, 12),
      rol: v.rol,
      kurumSube: v.rol === "SUPER_ADMIN" ? null : v.kurumSube!,
    },
    select: adminSelect,
  })
  console.log(`[Yönetim] ${y.deger.email}: yönetici oluşturdu → ${admin.email} (${admin.rol} ${admin.kurumSube ?? ""})`)
  return NextResponse.json(admin, { status: 201 })
}
