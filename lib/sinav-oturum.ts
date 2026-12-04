import type { Prisma } from "@prisma/client"
import { oturumEtiketi, tarihEtiketi } from "@/lib/subeler/tanim"
import { gunToDate, type SinavOturumGirdi } from "@/lib/yonetim"

export class SinavHatasi extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message)
  }
}

/**
 * Sınav ve oturum sınıflarını şubenin sınıf listesine göre doğrular.
 * Oturum sınıfları sınavın sınıflarının (sınavda seçim yoksa şubenin tüm sınıflarının) içinde olmalıdır.
 */
export function siniflariDogrula(
  subeSiniflari: readonly string[],
  sinavSiniflari: string[],
  oturumlar: Pick<SinavOturumGirdi, "ad" | "siniflar">[]
) {
  const gecersiz = sinavSiniflari.filter((s) => !subeSiniflari.includes(s))
  if (gecersiz.length) throw new SinavHatasi(`Geçersiz sınıf: ${gecersiz.join(", ")}`)

  const izinli = sinavSiniflari.length ? sinavSiniflari : subeSiniflari
  for (const o of oturumlar) {
    const disarida = o.siniflar.filter((s) => !izinli.includes(s))
    if (disarida.length) {
      throw new SinavHatasi(
        `"${o.ad}" oturumundaki ${disarida.join(", ")} bu sınava başvurabilecek sınıflar arasında değil`
      )
    }
  }
}

/** Sıralama ve geriye dönük gösterim için sınavın günü/saati: en erken oturum */
export function ilkOturum(oturumlar: Pick<SinavOturumGirdi, "tarih" | "saat">[]) {
  const sirali = [...oturumlar].sort((a, b) => `${a.tarih} ${a.saat}`.localeCompare(`${b.tarih} ${b.saat}`))
  return sirali[0]
}

const gunStr = (d: Date) => d.toISOString().slice(0, 10)

/**
 * Sınavın oturumlarını panelden gelen listeyle eşitler:
 * id'si olan güncellenir, id'siz olan eklenir, listede olmayan silinir.
 * Öğrencinin seçtiği oturum silinemez (kapatılması önerilir).
 */
export async function oturumlariEsitle(tx: Prisma.TransactionClient, sinavId: string, liste: SinavOturumGirdi[]) {
  const mevcut = await tx.oturum.findMany({
    where: { sinavId },
    include: { _count: { select: { basvurular: true } } },
  })
  const gelenIdler = new Set(liste.filter((o) => o.id).map((o) => o.id!))

  for (const id of gelenIdler) {
    if (!mevcut.some((m) => m.id === id)) throw new SinavHatasi("Oturum bu sınava ait değil", 404)
  }

  const silinecek = mevcut.filter((m) => !gelenIdler.has(m.id))
  const dolu = silinecek.find((m) => m._count.basvurular > 0)
  if (dolu) {
    throw new SinavHatasi(
      `"${dolu.ad}" oturumunu ${dolu._count.basvurular} öğrenci seçti; silinemez. Silmek yerine oturumu kapatın.`,
      409
    )
  }
  if (silinecek.length) await tx.oturum.deleteMany({ where: { id: { in: silinecek.map((m) => m.id) } } })

  for (const o of liste) {
    const data = { ad: o.ad, tarih: gunToDate(o.tarih), saat: o.saat, siniflar: o.siniflar, aktif: o.aktif }
    if (!o.id) {
      await tx.oturum.create({ data: { ...data, sinavId } })
      continue
    }
    const eski = mevcut.find((m) => m.id === o.id)!
    await tx.oturum.update({ where: { id: o.id }, data })
    if (eski.ad !== o.ad || gunStr(eski.tarih) !== o.tarih || eski.saat !== o.saat) {
      await basvuruOturumBilgisiniGuncelle(tx, o.id, o)
    }
  }
}

/** Oturumun adı/günü/saati değişince onu seçen başvurulardaki etiketleri günceller */
export async function basvuruOturumBilgisiniGuncelle(
  tx: Prisma.TransactionClient,
  oturumId: string,
  o: { ad: string; tarih: string; saat: string }
) {
  await tx.basvuru.updateMany({
    where: { oturumId },
    data: { oturum: oturumEtiketi(o), sinavGunu: `${tarihEtiketi(o.tarih)} ${o.saat}` },
  })
}

/** Oturumlar değiştikten sonra sınavın sıralama günü/saatini ilk oturuma göre günceller */
export async function sinavTarihiniTazele(tx: Prisma.TransactionClient, sinavId: string) {
  const ilk = await tx.oturum.findFirst({ where: { sinavId }, orderBy: [{ tarih: "asc" }, { saat: "asc" }] })
  if (ilk) await tx.sinav.update({ where: { id: sinavId }, data: { tarih: ilk.tarih, saat: ilk.saat } })
}
