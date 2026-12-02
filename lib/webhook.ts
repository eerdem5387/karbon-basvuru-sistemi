/**
 * Okul yönetim sistemine gönderilen başvuru formatı (sync ucu tarafından kullanılır)
 */

import { Basvuru } from "@prisma/client"

interface WebhookPayload {
  id: string
  ogrenciAdSoyad: string
  ogrenciTc: string
  okul: string
  ogrenciSinifi: string
  ogrenciSube: string
  sinavGunu: string
  babaAdSoyad: string
  babaMeslek: string
  babaIsAdresi: string
  babaCepTel: string
  anneAdSoyad: string
  anneMeslek: string
  anneIsAdresi: string
  anneCepTel: string
  email: string
  createdAt: string
  updatedAt: string
}

/**
 * Başvuru verisini webhook formatına dönüştürür
 */
export function formatBasvuruForWebhook(basvuru: Basvuru): WebhookPayload {
  return {
    id: basvuru.id,
    ogrenciAdSoyad: basvuru.ogrenciAdSoyad,
    ogrenciTc: basvuru.ogrenciTc,
    okul: basvuru.okul,
    ogrenciSinifi: basvuru.ogrenciSinifi,
    ogrenciSube: basvuru.ogrenciSube,
    sinavGunu: basvuru.sinavGunu,
    babaAdSoyad: basvuru.babaAdSoyad,
    babaMeslek: basvuru.babaMeslek,
    babaIsAdresi: basvuru.babaIsAdresi,
    babaCepTel: basvuru.babaCepTel,
    anneAdSoyad: basvuru.anneAdSoyad,
    anneMeslek: basvuru.anneMeslek,
    anneIsAdresi: basvuru.anneIsAdresi,
    anneCepTel: basvuru.anneCepTel,
    email: basvuru.email,
    createdAt: basvuru.createdAt.toISOString(),
    updatedAt: basvuru.updatedAt.toISOString(),
  }
}

