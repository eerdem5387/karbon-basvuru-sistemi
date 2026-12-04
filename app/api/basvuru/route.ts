import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { basvuruSemasi } from "@/lib/basvuru-form"
import { istemciIp, rateLimit } from "@/lib/rate-limit"
import { subeDurumu } from "@/lib/sube-durum"
import { subeVerisi } from "@/lib/subeler"
import { basvurulabilirSiniflar, oturumEtiketi, tarihEtiketi, type SubeKod } from "@/lib/subeler/tanim"

const DUPLICATE_MESSAGE = "Bu TC Kimlik No ile bu sınava zaten başvuru yapılmış."

// IP başına 15 dakikada en fazla 5 başvuru (kardeşler için birden fazla başvuruya izin verir)
const LIMIT = 5
const PENCERE_MS = 15 * 60 * 1000

export async function POST(request: Request) {
  const sinir = rateLimit("basvuru", istemciIp(request), LIMIT, PENCERE_MS)
  if (!sinir.izin) {
    return NextResponse.json(
      { error: "Çok fazla başvuru yaptınız. Lütfen 15 dakika sonra tekrar deneyiniz." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(sinir.sifirlanmaMs / 1000)) } }
    )
  }

  try {
    const body = await request.json().catch(() => null)
    const veri = subeVerisi(typeof body?.sube === "string" ? body.sube : "")
    if (!veri) {
      return NextResponse.json({ error: "Geçersiz şube" }, { status: 400 })
    }

    // Form ve sınav durumu her istekte veritabanından okunur (süper admin anlık kapatabilir)
    const durum = await subeDurumu(veri.kod as SubeKod)
    if (!durum.basvuruAcik) {
      return NextResponse.json(
        { error: "Bu şube için şu anda başvuru alınmamaktadır." },
        { status: 403 }
      )
    }

    // İstemciyle aynı şema, aynı şube verisi ve güncel aktif sınavlar
    const v = basvuruSemasi({
      ...veri,
      siniflar: basvurulabilirSiniflar(veri.siniflar, durum.sinavlar),
      sinavlar: durum.sinavlar,
    }).parse(body)
    const sinav = durum.sinavlar.find((s) => s.id === v.sinavId)!
    // Şema, sınavın aktif oturumu varsa geçerli bir oturum seçildiğini doğrular
    const oturum = sinav.oturumlar.find((o) => o.id === v.oturumId)

    const mevcut = await prisma.basvuru.findFirst({
      where: { ogrenciTc: v.ogrenciTc, sinavId: sinav.id },
      select: { id: true },
    })
    if (mevcut) {
      return NextResponse.json(
        { error: DUPLICATE_MESSAGE, details: [{ path: ["ogrenciTc"], message: DUPLICATE_MESSAGE }] },
        { status: 409 }
      )
    }

    const basvuru = await prisma.basvuru.create({
      data: {
        ogrenciAdSoyad: `${v.ogrenciAd} ${v.ogrenciSoyad}`,
        ogrenciTc: v.ogrenciTc,
        okul: v.okul,
        ogrenciSinifi: v.ogrenciSinifi,
        kurumSube: veri.ad,
        sinavId: sinav.id,
        sinavSecimi: sinav.ad,
        sinavGunu: oturum
          ? `${tarihEtiketi(oturum.tarih)} ${oturum.saat}`
          : `${tarihEtiketi(sinav.tarih)} ${sinav.saat}`,
        oturumId: oturum?.id ?? null,
        oturum: oturum ? oturumEtiketi(oturum) : null,
        anneAdSoyad: `${v.anneAd} ${v.anneSoyad}`,
        anneMeslek: v.anneMeslek,
        anneCepTel: v.anneCepTel,
        babaAdSoyad: `${v.babaAd} ${v.babaSoyad}`,
        babaMeslek: v.babaMeslek,
        babaCepTel: v.babaCepTel,
        adresIl: veri.il,
        adresIlce: v.adresIlce,
        adresMahalle: v.adresMahalle,
        adresDetay: v.adresDetay,
      },
      select: { id: true },
    })

    return NextResponse.json(
      { success: true, message: "Başvurunuz başarıyla alındı. Teşekkür ederiz.", id: basvuru.id },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Formu eksiksiz ve doğru doldurunuz.",
          details: error.issues.map((i) => ({ path: i.path.map(String), message: i.message })),
        },
        { status: 400 }
      )
    }

    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P1001" || error.code === "P1002") {
        return NextResponse.json(
          { error: "Veritabanı bağlantı hatası. Lütfen daha sonra tekrar deneyiniz." },
          { status: 503 }
        )
      }
    }

    console.error("Başvuru hatası:", error)
    return NextResponse.json(
      { error: "Başvuru kaydedilirken bir hata oluştu. Lütfen tekrar deneyiniz." },
      { status: 500 }
    )
  }
}
