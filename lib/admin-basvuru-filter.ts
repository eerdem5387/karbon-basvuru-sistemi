import type { Prisma } from "@prisma/client"

type BasvuruLike = {
  kurumSube?: string | null
  okul?: string | null
}

/** Eski kayıtlarda kurumSube boş olabildiği için okul adından şube çıkarımı yapılır. */
const SUBE_OKUL_ARAMA: Record<string, string> = {
  Rize: "RİZE",
  Trabzon: "TRABZON",
}

export function subeOkulArama(kurumSube: string): string | undefined {
  return SUBE_OKUL_ARAMA[kurumSube]
}

export function basvuruSubeEslesir(b: BasvuruLike, kurumSube: string): boolean {
  if (b.kurumSube === kurumSube) return true
  const okulArama = subeOkulArama(kurumSube)
  if (okulArama && b.okul && b.okul.toUpperCase().includes(okulArama)) return true
  return false
}

/** basvuruSubeEslesir ile aynı kural, veritabanı sorgusu olarak (kaba eleme). */
export function subeWhere(kurumSube: string): Prisma.BasvuruWhereInput {
  const okulArama = subeOkulArama(kurumSube)
  if (!okulArama) return { kurumSube }
  return {
    OR: [{ kurumSube }, { okul: { contains: okulArama, mode: "insensitive" } }],
  }
}

export const LISTE_TURLERI = ["ana", "arsiv", "yedek"] as const
export type ListeTuru = (typeof LISTE_TURLERI)[number]

/**
 * - ana:   güncel (arşivlenmemiş) sınavlara gelen, elle arşivlenmemiş başvurular
 * - arsiv: güncel sınavlara gelip elle arşive alınan başvurular
 * - yedek: geçmiş sınavlara ait ya da sınav bağlantısı olmayan (eski sistemden) başvurular
 */
export function listeWhere(tur: ListeTuru): Prisma.BasvuruWhereInput {
  switch (tur) {
    case "ana":
      return { arsivlendi: false, sinav: { is: { arsivde: false } } }
    case "arsiv":
      return { arsivlendi: true, sinav: { is: { arsivde: false } } }
    case "yedek":
      return { OR: [{ sinavId: null }, { sinav: { is: { arsivde: true } } }] }
  }
}

export function listeTuruOku(params: URLSearchParams): ListeTuru {
  if (params.get("yedek") === "true") return "yedek"
  if (params.get("arsiv") === "true") return "arsiv"
  return "ana"
}
