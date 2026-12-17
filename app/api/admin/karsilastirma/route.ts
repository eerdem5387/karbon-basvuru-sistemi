import { NextResponse } from "next/server"
import { yetkiliSube } from "@/lib/yetki"
import { subeKarsilastirmasi } from "@/lib/karsilastirma-db"

/** Şubenin güncel ve geçmiş sınavlarına ait başvuru istatistikleri (karşılaştırma ekranı ve panel özeti) */
export async function GET(request: Request) {
  try {
    const y = await yetkiliSube(request)
    if (!y.ok) return y.yanit

    const veri = await subeKarsilastirmasi(y.deger.kurumSube)
    return NextResponse.json(veri, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("Sınav karşılaştırması hatası:", error)
    return NextResponse.json({ error: "Karşılaştırma verileri alınamadı" }, { status: 500 })
  }
}
