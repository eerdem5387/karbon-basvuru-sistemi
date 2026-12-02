import { NextRequest, NextResponse } from "next/server"
import { createHash, timingSafeEqual } from "crypto"
import { prisma } from "@/lib/prisma"
import { formatBasvuruForWebhook } from "@/lib/webhook"

/** Sabit süreli karşılaştırma (zamanlama saldırısına karşı). Hash ile uzunluk farkı da gizlenir. */
function secretEsit(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest()
  const hb = createHash("sha256").update(b).digest()
  return timingSafeEqual(ha, hb)
}

/**
 * Sync endpoint - Okul yönetim sisteminin geçmiş başvuruları çekmesi için
 * Secret ile korumalı
 */
export async function GET(request: NextRequest) {
  try {
    // Secret doğrulama
    const authHeader = request.headers.get("authorization")
    const expectedSecret = process.env.WEBHOOK_SECRET

    if (!expectedSecret) {
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      )
    }

    // Authorization header kontrolü: "Bearer SECRET" veya direkt secret
    const providedSecret = authHeader?.startsWith("Bearer ")
      ? authHeader.substring(7)
      : authHeader

    if (!providedSecret || !secretEsit(providedSecret, expectedSecret)) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // İsteğe bağlı parametreler (verilmezse tüm başvurular döner — geriye uyumlu)
    //   since:  ISO tarih, bu tarihten sonra güncellenenler
    //   limit:  en fazla kaç kayıt (1-1000)
    //   offset: kaç kayıt atlanacak
    const params = request.nextUrl.searchParams
    const sinceParam = params.get("since")
    const limitParam = params.get("limit")
    const offsetParam = params.get("offset")

    let since: Date | undefined
    if (sinceParam) {
      since = new Date(sinceParam)
      if (Number.isNaN(since.getTime())) {
        return NextResponse.json({ error: "Geçersiz since parametresi" }, { status: 400 })
      }
    }

    const limit = limitParam ? Number(limitParam) : undefined
    const offset = offsetParam ? Number(offsetParam) : undefined
    if (
      (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > 1000)) ||
      (offset !== undefined && (!Number.isInteger(offset) || offset < 0))
    ) {
      return NextResponse.json({ error: "Geçersiz limit/offset" }, { status: 400 })
    }

    const basvurular = await prisma.basvuru.findMany({
      where: since ? { updatedAt: { gt: since } } : undefined,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: limit,
      skip: offset,
    })

    // Webhook formatına dönüştür
    const formattedBasvurular = basvurular.map(basvuru => formatBasvuruForWebhook(basvuru))

    return NextResponse.json({
      success: true,
      count: formattedBasvurular.length,
      basvurular: formattedBasvurular
    })
  } catch (error) {
    console.error("[Sync] Hata:", error)
    return NextResponse.json(
      { error: "Failed to fetch basvurular" },
      { status: 500 }
    )
  }
}

