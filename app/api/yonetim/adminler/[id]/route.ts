import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { superAdmin } from "@/lib/yetki"
import { adminGuncelleSemasi, zodHata } from "@/lib/yonetim"

type Ctx = { params: Promise<{ id: string }> }

const select = { id: true, email: true, name: true, rol: true, kurumSube: true, createdAt: true } as const

async function digerSuperAdminVar(haricId: string) {
  return (await prisma.admin.count({ where: { rol: "SUPER_ADMIN", id: { not: haricId } } })) > 0
}

export async function PATCH(request: Request, { params }: Ctx) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit
  const { id } = await params

  const parsed = adminGuncelleSemasi.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: zodHata(parsed.error) }, { status: 400 })
  const v = parsed.data

  const mevcut = await prisma.admin.findUnique({ where: { id } })
  if (!mevcut) return NextResponse.json({ error: "Yönetici bulunamadı" }, { status: 404 })

  const yeniRol = v.rol ?? mevcut.rol
  const yeniSube = yeniRol === "SUPER_ADMIN" ? null : v.kurumSube !== undefined ? v.kurumSube : mevcut.kurumSube

  if (mevcut.rol === "SUPER_ADMIN" && yeniRol !== "SUPER_ADMIN" && !(await digerSuperAdminVar(id))) {
    return NextResponse.json({ error: "Son süper adminin rolü değiştirilemez" }, { status: 400 })
  }
  if (yeniRol === "SUBE_ADMIN" && !yeniSube) {
    return NextResponse.json({ error: "Şube admini için şube seçiniz" }, { status: 400 })
  }

  const admin = await prisma.admin.update({
    where: { id },
    data: {
      ...(v.name ? { name: v.name } : {}),
      ...(v.password ? { password: await bcrypt.hash(v.password, 12) } : {}),
      rol: yeniRol,
      kurumSube: yeniSube,
    },
    select,
  })
  console.log(
    `[Yönetim] ${y.deger.email}: ${admin.email} güncellendi`,
    { rol: admin.rol, kurumSube: admin.kurumSube, sifreDegisti: !!v.password }
  )
  return NextResponse.json(admin)
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const y = await superAdmin()
  if (!y.ok) return y.yanit
  const { id } = await params

  if (id === y.deger.id) {
    return NextResponse.json({ error: "Kendi hesabınızı silemezsiniz" }, { status: 400 })
  }
  const mevcut = await prisma.admin.findUnique({ where: { id }, select: { email: true, rol: true } })
  if (!mevcut) return NextResponse.json({ error: "Yönetici bulunamadı" }, { status: 404 })
  if (mevcut.rol === "SUPER_ADMIN" && !(await digerSuperAdminVar(id))) {
    return NextResponse.json({ error: "Son süper admin silinemez" }, { status: 400 })
  }

  await prisma.admin.delete({ where: { id } })
  console.log(`[Yönetim] ${y.deger.email}: ${mevcut.email} silindi`)
  return NextResponse.json({ success: true })
}
