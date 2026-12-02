/**
 * Basit, bellek içi sabit pencereli istek sınırlayıcı.
 *
 * Not: Vercel'de her sunucusuz örnek kendi belleğini tutar; bu yüzden sınır
 * örnek başına uygulanır. Toplu taramayı ciddi biçimde yavaşlatır ama
 * kesin bir global sınır değildir. Kesin sınır gerekirse Upstash/Redis
 * gibi paylaşılan bir depoya taşınmalıdır.
 */

type Kayit = { sayac: number; sifirlanma: number }

const depolar = new Map<string, Map<string, Kayit>>()

export type RateLimitSonuc = { izin: boolean; kalan: number; sifirlanmaMs: number }

export function rateLimit(
  ad: string,
  anahtar: string,
  limit: number,
  pencereMs: number
): RateLimitSonuc {
  let depo = depolar.get(ad)
  if (!depo) {
    depo = new Map()
    depolar.set(ad, depo)
  }

  const simdi = Date.now()

  // Bellek şişmesin diye süresi dolanları ara sıra temizle
  if (depo.size > 10_000) {
    for (const [k, v] of depo) if (v.sifirlanma <= simdi) depo.delete(k)
  }

  const kayit = depo.get(anahtar)
  if (!kayit || kayit.sifirlanma <= simdi) {
    depo.set(anahtar, { sayac: 1, sifirlanma: simdi + pencereMs })
    return { izin: true, kalan: limit - 1, sifirlanmaMs: pencereMs }
  }

  kayit.sayac++
  return {
    izin: kayit.sayac <= limit,
    kalan: Math.max(0, limit - kayit.sayac),
    sifirlanmaMs: kayit.sifirlanma - simdi,
  }
}

export function istemciIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0].trim()
  return request.headers.get("x-real-ip") ?? "bilinmiyor"
}
