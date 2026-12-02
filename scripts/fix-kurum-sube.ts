/**
 * Tek seferlik düzeltme: kurumSube alanı boş/"Belirtilmedi" olan eski başvuruları
 * okul adına göre "Rize" veya "Trabzon" olarak işaretler.
 *
 * Eskiden bu işlem /api/admin/basvurular GET isteği içinde arka planda yapılıyordu.
 *
 * Kullanım:
 *   npx tsx scripts/fix-kurum-sube.ts          # sadece ne değişeceğini gösterir
 *   npx tsx scripts/fix-kurum-sube.ts --uygula # değişiklikleri yazar
 *
 * DATABASE_URL için önce .env.local, sonra .env okunur.
 */
import { config } from "dotenv"
import { PrismaClient } from "@prisma/client"

config({ path: ".env.local" })
config()

const prisma = new PrismaClient()
const uygula = process.argv.includes("--uygula")

function subeTahmin(okul: string): string | null {
  const ad = okul.toLocaleUpperCase("tr-TR")
  if (ad.includes("RİZE")) return "Rize"
  if (ad.includes("TRABZON")) return "Trabzon"
  return null
}

async function main() {
  const adaylar = await prisma.basvuru.findMany({
    where: { OR: [{ kurumSube: "" }, { kurumSube: "Belirtilmedi" }] },
    select: { id: true, okul: true, kurumSube: true },
  })

  console.log(`Şubesi belirsiz başvuru: ${adaylar.length}`)

  let guncellenen = 0
  const belirsiz: typeof adaylar = []

  for (const b of adaylar) {
    const yeni = subeTahmin(b.okul)
    if (!yeni) {
      belirsiz.push(b)
      continue
    }
    console.log(`${b.id}  "${b.okul}"  →  ${yeni}`)
    if (uygula) {
      await prisma.basvuru.update({ where: { id: b.id }, data: { kurumSube: yeni } })
    }
    guncellenen++
  }

  if (belirsiz.length > 0) {
    console.log(`\nOkul adından şube çıkarılamayan ${belirsiz.length} kayıt (elle bakılmalı):`)
    for (const b of belirsiz) console.log(`  ${b.id}  "${b.okul}"`)
  }

  console.log(
    uygula
      ? `\n${guncellenen} kayıt güncellendi.`
      : `\n${guncellenen} kayıt güncellenecek. Yazmak için --uygula ile çalıştırın.`
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
