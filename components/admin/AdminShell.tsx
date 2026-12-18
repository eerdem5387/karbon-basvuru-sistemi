'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { AnimatePresence, motion } from 'framer-motion'
import { SUBE_ADLARI } from '@/lib/subeler/tanim'
import { useAdminSube } from '@/components/admin/useAdminSube'
import { Ikon, basHarfler, type IkonAdi } from '@/components/admin/ui'

type NavOgesi = { href: string; ad: string; ikon: IkonAdi; aciklama: string; subeli: boolean }

const SUBE_NAV: NavOgesi[] = [
  { href: '/admin/dashboard', ad: 'Başvurular', ikon: 'liste', aciklama: 'Güncel sınav başvuruları', subeli: true },
  { href: '/admin/analiz', ad: 'Analiz', ikon: 'grafik', aciklama: 'Okul ve sınıf grafikleri', subeli: true },
  { href: '/admin/arsiv', ad: 'Arşiv', ikon: 'arsiv', aciklama: 'Sınav karşılaştırması, arşiv', subeli: true },
  { href: '/admin/yedek', ad: 'Eski sınavlar', ikon: 'yedek', aciklama: 'Geçmiş dönem kayıtları', subeli: true },
]
const SUPER_NAV: NavOgesi = {
  href: '/admin/yonetim',
  ad: 'Sınav ve form yönetimi',
  ikon: 'ayar',
  aciklama: 'Sınavlar, oturumlar, yöneticiler',
  subeli: false,
}

/**
 * Tüm yönetim sayfalarının ortak iskeleti: kenar menü, şube seçimi (süper admin),
 * kullanıcı kartı, mobil menü, oturum kontrolü ve bildirim/onay altyapısı.
 */
export function AdminShell({
  baslik,
  aciklama,
  eylemler,
  children,
  yalnizSuper = false,
}: {
  baslik: string
  aciklama?: ReactNode
  eylemler?: ReactNode
  children: ReactNode
  yalnizSuper?: boolean
}) {
  const { session, status, isSuper, sube, ekle } = useAdminSube()
  const router = useRouter()
  const pathname = usePathname()
  // Menünün açıldığı sayfa: sayfa/şube değişince menü kendiliğinden kapanır
  const [menuSayfasi, setMenuSayfasi] = useState<string | null>(null)
  const menuAcik = menuSayfasi === `${pathname}|${sube}`
  const setMenuAcik = (v: boolean) => setMenuSayfasi(v ? `${pathname}|${sube}` : null)

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/admin/login')
    else if (status === 'authenticated' && yalnizSuper && !isSuper) router.replace('/admin/dashboard')
  }, [status, isSuper, yalnizSuper, router])


  if (status !== 'authenticated' || (yalnizSuper && !isSuper)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600" />
      </div>
    )
  }

  const nav = isSuper ? [...SUBE_NAV, SUPER_NAV] : SUBE_NAV
  const ad = session?.user?.name || session?.user?.email || 'Yönetici'

  const kenarMenu = (
    <div className="flex h-full flex-col">
      <Link href={ekle('/admin/dashboard')} className="flex items-center gap-3 px-5 pt-6 pb-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" className="h-10 w-10 rounded-full bg-white p-0.5" />
        <div className="leading-tight">
          <p className="text-[15px] font-bold text-white">Karbon Kurs Plus</p>
          <p className="text-xs text-brand-200/80">Başvuru yönetimi</p>
        </div>
      </Link>

      {/* Şube */}
      <div className="px-4 pb-4">
        {isSuper ? (
          <div>
            <p className="mb-1.5 px-1 text-[11px] font-semibold tracking-wider text-brand-200/70 uppercase">Şube</p>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1 ring-1 ring-white/10" role="tablist" aria-label="Şube seçimi">
              {SUBE_ADLARI.map((s) => {
                const secili = s === sube && pathname !== SUPER_NAV.href
                return (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={secili}
                    onClick={() =>
                      router.push(`${pathname === SUPER_NAV.href ? '/admin/dashboard' : pathname}?sube=${s}`)
                    }
                    className={`rounded-lg px-2 py-1.5 text-sm font-semibold transition ${
                      secili ? 'bg-white text-brand-900 shadow' : 'text-brand-100 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {s}
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/30 text-brand-100">
              <Ikon ad="konum" className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <p className="text-[11px] text-brand-200/70">Şube</p>
              <p className="text-sm font-semibold text-white">{sube}</p>
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-3" aria-label="Panel menüsü">
        {nav.map((n) => {
          const aktif = pathname === n.href
          return (
            <Link
              key={n.href}
              href={n.subeli ? ekle(n.href) : n.href}
              aria-current={aktif ? 'page' : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                aktif ? 'bg-white text-brand-900 shadow-sm' : 'text-brand-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition ${
                  aktif ? 'bg-brand-600 text-white' : 'bg-white/5 text-brand-200 group-hover:text-white'
                }`}
              >
                <Ikon ad={n.ikon} className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold">{n.ad}</span>
                <span className={`block truncate text-xs ${aktif ? 'text-slate-500' : 'text-brand-200/60'}`}>{n.aciklama}</span>
              </span>
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white">
            {basHarfler(ad)}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold text-white">{ad}</p>
            <p className="truncate text-xs text-brand-200/70">{isSuper ? 'Süper admin' : `${sube} şube yöneticisi`}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut({ redirect: true, callbackUrl: '/admin/login' })}
            className="rounded-lg p-2 text-brand-200 transition hover:bg-white/10 hover:text-white"
            title="Çıkış yap"
            aria-label="Çıkış yap"
          >
            <Ikon ad="cikis" className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50">
        {/* Masaüstü kenar menü */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 bg-gradient-to-b from-brand-900 to-brand-950 lg:block">
          {kenarMenu}
        </aside>

        {/* Mobil üst çubuk */}
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMenuAcik(true)}
            className="-ml-1 rounded-lg p-2 text-slate-700 hover:bg-slate-100"
            aria-label="Menüyü aç"
          >
            <Ikon ad="menu" className="h-6 w-6" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-8 w-8 rounded-full" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-bold text-slate-900">{baslik}</p>
            {pathname !== SUPER_NAV.href && <p className="text-xs text-slate-500">{sube} şubesi</p>}
          </div>
        </div>

        <AnimatePresence>
          {menuAcik && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
                onClick={() => setMenuAcik(false)}
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-gradient-to-b from-brand-900 to-brand-950 shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => setMenuAcik(false)}
                  className="absolute top-5 right-3 rounded-lg p-2 text-brand-100 hover:bg-white/10"
                  aria-label="Menüyü kapat"
                >
                  <Ikon ad="kapat" />
                </button>
                {kenarMenu}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        <div className="lg:pl-72">
          <header className="hidden border-b border-slate-200 bg-white lg:block">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-8 py-5">
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold tracking-tight text-slate-900">{baslik}</h1>
                {aciklama && <div className="mt-0.5 text-sm text-slate-500">{aciklama}</div>}
              </div>
              {eylemler && <div className="flex shrink-0 flex-wrap items-center gap-2">{eylemler}</div>}
            </div>
          </header>
          {eylemler && (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">{eylemler}</div>
          )}
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
    </div>
  )
}
