import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { subeAdMi, type SubeAd } from "@/lib/subeler/tanim"

export const ROLLER = ["SUPER_ADMIN", "SUBE_ADMIN"] as const
export type Rol = (typeof ROLLER)[number]

export type AktifAdmin = { id: string; email: string; name: string; rol: Rol; kurumSube: string | null }

type Sonuc<T> = { ok: true; deger: T } | { ok: false; yanit: NextResponse }

const hata = (mesaj: string, status: number) => ({
  ok: false as const,
  yanit: NextResponse.json({ error: mesaj }, { status }),
})

/**
 * Oturumdaki admini veritabanından doğrular. Rol ve şube JWT'den değil DB'den okunur;
 * böylece silinen ya da rolü değişen bir yönetici oturum süresi dolmadan da etkilenir.
 */
export async function aktifAdmin(): Promise<Sonuc<AktifAdmin>> {
  const session = await auth()
  if (!session?.user?.id) return hata("Yetkisiz erişim", 401)

  const admin = await prisma.admin.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, name: true, rol: true, kurumSube: true },
  })
  if (!admin) return hata("Oturum geçersiz, lütfen yeniden giriş yapınız", 401)

  const rol: Rol = admin.rol === "SUPER_ADMIN" ? "SUPER_ADMIN" : "SUBE_ADMIN"
  return { ok: true, deger: { ...admin, rol } }
}

export async function superAdmin(): Promise<Sonuc<AktifAdmin>> {
  const r = await aktifAdmin()
  if (!r.ok) return r
  if (r.deger.rol !== "SUPER_ADMIN") return hata("Bu işlem için süper admin yetkisi gerekir", 403)
  return r
}

/**
 * İşlem yapılacak şubeyi belirler.
 * - Şube admini: her zaman kendi şubesi (istekteki `sube` yok sayılır).
 * - Süper admin: `?sube=Rize|Trabzon` parametresi zorunludur.
 */
export async function yetkiliSube(request: Request): Promise<Sonuc<{ admin: AktifAdmin; kurumSube: SubeAd }>> {
  const r = await aktifAdmin()
  if (!r.ok) return r
  const admin = r.deger

  if (admin.rol === "SUPER_ADMIN") {
    const istenen = new URL(request.url).searchParams.get("sube")
    if (!subeAdMi(istenen)) return hata("Şube seçiniz", 400)
    return { ok: true, deger: { admin, kurumSube: istenen } }
  }

  if (!subeAdMi(admin.kurumSube)) return hata("Kurum şubesi bilgisi bulunamadı", 403)
  return { ok: true, deger: { admin, kurumSube: admin.kurumSube } }
}
