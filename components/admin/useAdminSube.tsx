'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { subeAdMi } from '@/lib/subeler/tanim'

/**
 * Admin sayfalarında hangi şubenin gösterileceğini belirler.
 * - Şube admini: kendi şubesi
 * - Süper admin: URL'deki ?sube= (varsayılan Rize); API çağrılarına da aynı parametre eklenir
 */
export function useAdminSube() {
  const { data: session, status } = useSession()
  const searchParams = useSearchParams()
  const isSuper = session?.user?.rol === 'SUPER_ADMIN'

  const istenen = searchParams.get('sube')
  const sube: string = isSuper ? (subeAdMi(istenen) ? istenen : 'Rize') : (session?.user?.kurumSube ?? '')

  /** API ve sayfa linklerine eklenecek sorgu parçası ("" veya "sube=Rize") */
  const subeQuery = isSuper ? `sube=${encodeURIComponent(sube)}` : ''
  const ekle = (url: string) => (subeQuery ? `${url}${url.includes('?') ? '&' : '?'}${subeQuery}` : url)

  return { session, status, isSuper, sube, subeQuery, ekle }
}

export type AdminSinav = { id: string; ad: string; tarih: string; saat: string; aktif: boolean; arsivde: boolean }

/** Şubenin veritabanındaki sınavları (filtre ve sayım için) */
export function useSubeSinavlari(hazir: boolean, ekle: (url: string) => string, sube: string) {
  const [sinavlar, setSinavlar] = useState<AdminSinav[]>([])
  useEffect(() => {
    if (!hazir || !sube) return
    let iptal = false
    fetch(ekle('/api/admin/sinavlar'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => !iptal && setSinavlar(Array.isArray(d) ? d : []))
      .catch(() => !iptal && setSinavlar([]))
    return () => {
      iptal = true
    }
    // ekle, sube'den türetildiği için sube yeterli
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hazir, sube])
  return sinavlar
}
