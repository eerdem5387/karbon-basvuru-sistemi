import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { tcKimlikValidator } from "@/lib/validations"
import { istemciIp, rateLimit } from "@/lib/rate-limit"
import { tarihEtiketi } from "@/lib/subeler/tanim"

const tcSchema = z
  .string()
  .length(11)
  .regex(/^\d+$/)
  .refine(tcKimlikValidator)

// IP başına 15 dakikada en fazla 20 sorgu (TC taramasını engellemek için)
const LIMIT = 20
const PENCERE_MS = 15 * 60 * 1000

export async function POST(request: Request) {
  const sinir = rateLimit("sinav-giris-belgesi", istemciIp(request), LIMIT, PENCERE_MS)
  if (!sinir.izin) {
    return NextResponse.json(
      { error: "Çok fazla sorgu yaptınız. Lütfen birkaç dakika sonra tekrar deneyiniz." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(sinir.sifirlanmaMs / 1000)) },
      }
    )
  }

  try {
    const body = await request.json()
    const { ogrenciTc } = body

    // TC validasyonu
    const validatedTc = tcSchema.parse(ogrenciTc)

    // Başvuruyu bul (aynı TC ile birden fazla başvuru olabileceği için son başvuruyu al)
    const basvuru = await prisma.basvuru.findFirst({
      where: { ogrenciTc: validatedTc },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        ogrenciAdSoyad: true,
        ogrenciTc: true,
        okul: true,
        ogrenciSinifi: true,
        kurumSube: true,
        sinavSecimi: true,
        oturum: true,
        sinavSalonu: true,
        sinavAdresi: true,
        sinavTarihi: true,
        sinavSaati: true,
        digerNotlar: true,
        oturumKaydi: { select: { ad: true, tarih: true, saat: true } },
        sinav: { select: { ad: true, tarih: true, saat: true, tarihMetni: true, yer: true } },
      },
    })

    if (!basvuru) {
      return NextResponse.json(
        { error: "Bu TC Kimlik No ile yapılmış bir başvuru bulunamadı.", kod: "BULUNAMADI" },
        { status: 404 }
      )
    }

    // Tarih ve saat öğrencinin seçtiği oturumdan gelir; oturum yoksa sınavın kendi günü/saati.
    // Eski kayıtlarda admin elle girdiyse o değer önceliklidir.
    // Sınav/oturum sonradan silindiyse başvuruda kalan "ad · tarih · saat" etiketi kullanılır.
    const { oturumKaydi: o, sinav } = basvuru
    const isoGun = (d: Date) => d.toISOString().slice(0, 10)
    const [etiketAd, etiketTarih, etiketSaat] = (basvuru.oturum ?? "").split(" · ")
    const tarih =
      basvuru.sinavTarihi ||
      (o ? tarihEtiketi(isoGun(o.tarih)) : sinav ? sinav.tarihMetni || tarihEtiketi(isoGun(sinav.tarih)) : etiketTarih) ||
      null
    const saat = basvuru.sinavSaati || o?.saat || sinav?.saat || etiketSaat || null

    if (!tarih || !saat) {
      return NextResponse.json(
        { error: "Başvurunuzda sınav tarihi ve saati bilgisi bulunamadı. Lütfen şubeyle iletişime geçiniz.", kod: "HAZIRLANMADI" },
        { status: 404 }
      )
    }

    const belge = {
      id: basvuru.id,
      ogrenciAdSoyad: basvuru.ogrenciAdSoyad,
      ogrenciTc: basvuru.ogrenciTc,
      okul: basvuru.okul,
      ogrenciSinifi: basvuru.ogrenciSinifi,
      kurumSube: basvuru.kurumSube,
      sinavAdi: basvuru.sinavSecimi || sinav?.ad || "Bursluluk Sınavı",
      // Başvuruda kaydedilen etiket "1. Oturum · tarih · saat" biçiminde; belgede yalnızca adı gösterilir
      oturum: o?.ad || etiketAd || null,
      tarih,
      saat,
      salon: basvuru.sinavSalonu,
      adres: basvuru.sinavAdresi || sinav?.yer || null,
      notlar: basvuru.digerNotlar,
    }

    return NextResponse.json({ success: true, belge }, { status: 200 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Geçersiz TC Kimlik No" },
        { status: 400 }
      )
    }

    console.error("Sınav giriş belgesi sorgulama hatası:", error)
    return NextResponse.json(
      { error: "Bir hata oluştu" },
      { status: 500 }
    )
  }
}

