import { NextResponse } from "next/server"
import { yetkiliSube } from "@/lib/yetki"
import { subeBasvurulari } from "@/lib/admin-basvuru-db"
import { listeTuruOku } from "@/lib/admin-basvuru-filter"

export async function GET(request: Request) {
  try {
    const y = await yetkiliSube(request)
    if (!y.ok) return y.yanit

    const tur = listeTuruOku(new URL(request.url).searchParams)
    const basvurular = await subeBasvurulari(y.deger.kurumSube, tur)

    return NextResponse.json(basvurular, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    })
  } catch (error) {
    console.error("Başvurular getirme hatası:", error)

    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P1001" || error.code === "P1002") {
        return NextResponse.json({ error: "Veritabanı bağlantı hatası" }, { status: 503 })
      }
    }

    return NextResponse.json({ error: "Başvurular getirilirken bir hata oluştu" }, { status: 500 })
  }
}
