import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import * as XLSX from "xlsx"
import { yetkiliSube } from "@/lib/yetki"
import { subeBasvurulari } from "@/lib/admin-basvuru-db"
import { listeTuruOku, type ListeTuru } from "@/lib/admin-basvuru-filter"
import { z } from "zod"

export async function GET(request: Request) {
  try {
    const y = await yetkiliSube(request)
    if (!y.ok) return y.yanit
    const { kurumSube } = y.deger

    // Query parametreleri (paneldeki filtrelerle aynı)
    const { searchParams } = new URL(request.url)
    const tur = listeTuruOku(searchParams)
    const tarihBaslangic = searchParams.get("tarihBaslangic")
    const tarihBitis = searchParams.get("tarihBitis")
    const sinif = searchParams.get("sinif")
    const okul = searchParams.get("okul")
    const sinav = searchParams.get("sinav")

    const ek: Prisma.BasvuruWhereInput[] = []
    if (tarihBaslangic || tarihBitis) {
      const createdAt: Prisma.DateTimeFilter = {}
      if (tarihBaslangic) createdAt.gte = new Date(tarihBaslangic)
      if (tarihBitis) createdAt.lte = new Date(tarihBitis + "T23:59:59")
      ek.push({ createdAt })
    }
    if (sinif) ek.push({ ogrenciSinifi: sinif })
    if (okul) ek.push({ okul })
    if (sinav) {
      ek.push(
        sinav === "Belirtilmedi"
          ? { OR: [{ sinavSecimi: null }, { sinavSecimi: "" }] }
          : { sinavSecimi: sinav }
      )
    }

    const basvurular = await subeBasvurulari(kurumSube, tur, ek)
    return excelYaniti(basvurular, tur, kurumSube)
  } catch (error) {
    return hataYaniti(error)
  }
}

type ExcelBasvuru = Awaited<ReturnType<typeof subeBasvurulari>>[number]

function excelYaniti(basvurular: ExcelBasvuru[], tur: ListeTuru, kurumSube: string) {
  const sheetAdi = tur === "yedek" ? "Yedek Basvurular" : tur === "arsiv" ? "Arsiv Basvurular" : "Ana Basvurular"
  const dosyaOnek = `${kurumSube.toLowerCase()}-${tur === "ana" ? "ana" : tur}-basvurular`
  const gun = new Date().toISOString().split("T")[0]

  const excelData = basvurular.map((b, index) => ({
    "Sıra": index + 1,
    "Kurum Şubesi": b.kurumSube,
    "Öğrenci Ad Soyad": b.ogrenciAdSoyad,
    "TC Kimlik No": b.ogrenciTc,
    "Okul": b.okul,
    "Sınıf": b.ogrenciSinifi,
    "Sınav": b.sinavSecimi || "-",
    "Sınav Günü": b.sinavGunu || "-",
    "Sınav Tarihi (Belge)": b.sinavTarihi || "-",
    "Sınav Saati (Belge)": b.sinavSaati || "-",
    "Sıra Numarası": b.siraNumarasi || "-",
    "Oturum": b.oturum || "-",
    "Sınav Salonu": b.sinavSalonu || "-",
    "Sınav Adresi": b.sinavAdresi || "-",
    "Diğer Notlar": b.digerNotlar || "-",
    "Anne Ad Soyad": b.anneAdSoyad,
    "Anne Meslek": b.anneMeslek,
    "Anne Cep Tel": b.anneCepTel,
    "Baba Ad Soyad": b.babaAdSoyad,
    "Baba Meslek": b.babaMeslek,
    "Baba Cep Tel": b.babaCepTel,
    "İl": b.adresIl || "-",
    "İlçe": b.adresIlce || "-",
    "Mahalle / Köy": b.adresMahalle || "-",
    "Adres Detayı": b.adresDetay || "-",
    "E-posta": b.email || "-",
    "Başvuru Tarihi": new Date(b.createdAt).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }),
  }))

  const ws = XLSX.utils.json_to_sheet(excelData)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetAdi.slice(0, 31))
  const excelBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" })

  return new NextResponse(excelBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${dosyaOnek}-${gun}.xlsx"`,
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  })
}

function hataYaniti(error: unknown) {
  console.error("Excel export hatası:", error)
  if (error && typeof error === "object" && "code" in error) {
    if (error.code === "P1001" || error.code === "P1002") {
      return NextResponse.json({ error: "Veritabanı bağlantı hatası" }, { status: 503 })
    }
  }
  return NextResponse.json({ error: "Excel dosyası oluşturulurken bir hata oluştu" }, { status: 500 })
}

const idSemasi = z.object({ ids: z.array(z.string().min(1)).min(1).max(10000) })

/** Panelde görünen (aranmış/filtrelenmiş) listenin aynısını, verilen id'lerle dışa aktarır */
export async function POST(request: Request) {
  try {
    const y = await yetkiliSube(request)
    if (!y.ok) return y.yanit
    const { kurumSube } = y.deger
    const tur = listeTuruOku(new URL(request.url).searchParams)

    const parsed = idSemasi.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: "Dışa aktarılacak başvuru yok" }, { status: 400 })

    const basvurular = await subeBasvurulari(kurumSube, tur, [{ id: { in: parsed.data.ids } }])
    return excelYaniti(basvurular, tur, kurumSube)
  } catch (error) {
    return hataYaniti(error)
  }
}
