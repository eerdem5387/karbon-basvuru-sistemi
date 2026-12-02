import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { basvuruSubeEslesir, listeWhere, subeWhere, type ListeTuru } from "@/lib/admin-basvuru-filter"

/** Admin listesi / Excel için seçilen alanlar */
export const basvuruSelectAdmin = {
  id: true,
  ogrenciAdSoyad: true,
  ogrenciTc: true,
  okul: true,
  ogrenciSinifi: true,
  ogrenciSube: true,
  kurumSube: true,
  sinavGunu: true,
  sinavId: true,
  sinavSecimi: true,
  sinavSaati: true,
  siraNumarasi: true,
  oturum: true,
  sinavSalonu: true,
  sinavAdresi: true,
  sinavTarihi: true,
  digerNotlar: true,
  babaAdSoyad: true,
  babaMeslek: true,
  babaDurumu: true,
  babaIsAdresi: true,
  babaCepTel: true,
  anneAdSoyad: true,
  anneMeslek: true,
  anneDurumu: true,
  anneIsAdresi: true,
  anneCepTel: true,
  adresIl: true,
  adresIlce: true,
  adresMahalle: true,
  adresDetay: true,
  email: true,
  arsivlendi: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.BasvuruSelect

/**
 * Bir şubenin belirli listedeki (ana/arşiv/yedek) başvuruları.
 * SQL filtresi kaba eleme yapar; Türkçe "İ" karşılaştırması Postgres ile JS arasında
 * farklılık gösterebildiği için şube eşleşmesi JS'de kesinleştirilir.
 */
export async function subeBasvurulari(
  kurumSube: string,
  tur: ListeTuru,
  ekKosullar: Prisma.BasvuruWhereInput[] = []
) {
  const rows = await prisma.basvuru.findMany({
    where: { AND: [subeWhere(kurumSube), listeWhere(tur), ...ekKosullar] },
    select: basvuruSelectAdmin,
    orderBy: { createdAt: "desc" },
  })
  return rows.filter((b) => basvuruSubeEslesir(b, kurumSube))
}
