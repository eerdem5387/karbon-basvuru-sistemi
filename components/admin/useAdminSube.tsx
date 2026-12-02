'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SUBE_ADLARI, subeAdMi, type SubeAd } from '@/lib/subeler/tanim'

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

/** Süper admin için şube geçişi ve yönetim paneli bağlantısı */
export function SuperAdminCubugu({ sube }: { sube: string }) {
  const router = useRouter()
  const pathname = usePathname()
  return (
    <div className="bg-slate-900 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 text-sm">
          <span className="rounded-md bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-900">SÜPER ADMİN</span>
          <span className="text-slate-300">Görüntülenen şube:</span>
          <div className="flex rounded-lg bg-white/10 p-0.5" role="tablist" aria-label="Şube seçimi">
            {SUBE_ADLARI.map((s: SubeAd) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={s === sube}
                onClick={() => router.replace(`${pathname}?sube=${s}`)}
                className={`rounded-md px-3 py-1 text-sm font-semibold transition ${
                  s === sube ? 'bg-white text-slate-900' : 'text-slate-200 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <Link
          href="/admin/yonetim"
          className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20"
        >
          Sınav ve form yönetimi →
        </Link>
      </div>
    </div>
  )
}
