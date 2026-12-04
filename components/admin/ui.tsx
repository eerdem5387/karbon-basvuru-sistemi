'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

// ---------------------------------------------------------------------------
// İkonlar (24px çizgi ikonları)
// ---------------------------------------------------------------------------
const YOLLAR = {
  liste: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  arsiv: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4',
  yedek: 'M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4',
  ayar: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z',
  cikis: 'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
  ara: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  indir: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4',
  kapat: 'M6 18L18 6M6 6l12 12',
  menu: 'M4 6h16M4 12h16M4 18h16',
  yenile: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  telefon: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z',
  kopya: 'M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z',
  tamam: 'M5 13l4 4L19 7',
  uyari: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
  bilgi: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  sol: 'M15 19l-7-7 7-7',
  sag: 'M9 5l7 7-7 7',
  asagi: 'M19 9l-7 7-7-7',
  geriAl: 'M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6',
  takvim: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  ogrenci: 'M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z',
  kullanici: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  konum: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z',
  grafik: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6',
  filtre: 'M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z',
  belge: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  goz: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z',
  gozKapali: 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21',
  kilit: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
  mesaj: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
} as const

export type IkonAdi = keyof typeof YOLLAR

export function Ikon({ ad, className = 'h-5 w-5' }: { ad: IkonAdi; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={YOLLAR[ad]} />
    </svg>
  )
}

export function Yukleniyor({ className = 'h-5 w-5' }: { className?: string }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />
}

// ---------------------------------------------------------------------------
// Bildirimler (toast) ve onay penceresi
// ---------------------------------------------------------------------------
type BildirimTuru = 'basari' | 'hata' | 'bilgi'
type Bildirim = { id: number; tur: BildirimTuru; mesaj: string; eylem?: { etiket: string; fn: () => void } }

type OnayIstegi = {
  baslik: string
  mesaj: ReactNode
  onayEtiketi?: string
  tehlikeli?: boolean
  coz: (v: boolean) => void
}

type PanelBaglami = {
  bildir: (mesaj: string, tur?: BildirimTuru, eylem?: Bildirim['eylem']) => void
  onayla: (o: Omit<OnayIstegi, 'coz'>) => Promise<boolean>
}

const Baglam = createContext<PanelBaglami | null>(null)

export function usePanel() {
  const b = useContext(Baglam)
  if (!b) throw new Error('usePanel, PanelSaglayici içinde kullanılmalı')
  return b
}

let bildirimSayac = 0

export function PanelSaglayici({ children }: { children: ReactNode }) {
  const [bildirimler, setBildirimler] = useState<Bildirim[]>([])
  const [onay, setOnay] = useState<OnayIstegi | null>(null)

  const kaldir = useCallback((id: number) => setBildirimler((l) => l.filter((b) => b.id !== id)), [])

  const bildir = useCallback<PanelBaglami['bildir']>(
    (mesaj, tur = 'basari', eylem) => {
      const id = ++bildirimSayac
      setBildirimler((l) => [...l.slice(-3), { id, tur, mesaj, eylem }])
      setTimeout(() => kaldir(id), eylem ? 8000 : 4500)
    },
    [kaldir]
  )

  const onayla = useCallback<PanelBaglami['onayla']>(
    (o) => new Promise<boolean>((coz) => setOnay({ ...o, coz })),
    []
  )

  const kapatOnay = (v: boolean) => {
    onay?.coz(v)
    setOnay(null)
  }

  return (
    <Baglam.Provider value={{ bildir, onayla }}>
      {children}

      {/* Bildirimler */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
        aria-live="polite"
      >
        <AnimatePresence>
          {bildirimler.map((b) => (
            <motion.div
              key={b.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-2xl ring-1 ring-black/5"
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                  b.tur === 'basari' ? 'bg-emerald-500' : b.tur === 'hata' ? 'bg-rose-500' : 'bg-sky-500'
                }`}
              >
                <Ikon ad={b.tur === 'basari' ? 'tamam' : b.tur === 'hata' ? 'kapat' : 'bilgi'} className="h-3.5 w-3.5" />
              </span>
              <p className="flex-1 leading-relaxed">{b.mesaj}</p>
              {b.eylem && (
                <button
                  type="button"
                  onClick={() => {
                    b.eylem!.fn()
                    kaldir(b.id)
                  }}
                  className="shrink-0 font-semibold text-brand-300 hover:text-brand-200"
                >
                  {b.eylem.etiket}
                </button>
              )}
              <button type="button" onClick={() => kaldir(b.id)} className="shrink-0 text-slate-400 hover:text-white" aria-label="Kapat">
                <Ikon ad="kapat" className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Onay penceresi */}
      <AnimatePresence>
        {onay && <OnayPenceresi onay={onay} kapat={kapatOnay} />}
      </AnimatePresence>
    </Baglam.Provider>
  )
}

function OnayPenceresi({ onay, kapat }: { onay: OnayIstegi; kapat: (v: boolean) => void }) {
  const onayRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    onayRef.current?.focus()
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && kapat(false)
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [kapat])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/50 p-4 backdrop-blur-sm sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && kapat(false)}
    >
      <motion.div
        role="alertdialog"
        aria-modal
        aria-labelledby="onay-baslik"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex gap-4">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
              onay.tehlikeli ? 'bg-amber-100 text-amber-600' : 'bg-brand-100 text-brand-700'
            }`}
          >
            <Ikon ad={onay.tehlikeli ? 'uyari' : 'bilgi'} className="h-6 w-6" />
          </span>
          <div>
            <h2 id="onay-baslik" className="text-base font-bold text-slate-900">
              {onay.baslik}
            </h2>
            <div className="mt-1.5 text-sm leading-relaxed text-slate-600">{onay.mesaj}</div>
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => kapat(false)} className="btn-ikincil">
            Vazgeç
          </button>
          <button
            ref={onayRef}
            type="button"
            onClick={() => kapat(true)}
            className={onay.tehlikeli ? 'btn-birincil bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500/30' : 'btn-birincil'}
          >
            {onay.onayEtiketi ?? 'Onayla'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ---------------------------------------------------------------------------
// Küçük yardımcılar
// ---------------------------------------------------------------------------

/** Türkçe karakterlerden bağımsız arama için metni sadeleştirir */
export function sadelestir(s: string) {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[âà]/g, 'a')
    .replace(/[îì]/g, 'i')
    .replace(/[ûù]/g, 'u')
}

/** 5321234567 → 0532 123 45 67 */
export function telefonGoster(tel: string) {
  const d = tel.replace(/\D/g, '').replace(/^0/, '')
  if (d.length !== 10) return tel
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`
}

export function basHarfler(ad: string) {
  return ad
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase('tr-TR'))
    .join('')
}

const GUN = 24 * 60 * 60 * 1000

/** "Bugün 14:32", "Dün 09:10", "3 gün önce", ya da tarih */
export function goreliTarih(iso: string) {
  const t = new Date(iso)
  const tz = { timeZone: 'Europe/Istanbul' } as const
  const gunAnahtari = (d: Date) => d.toLocaleDateString('en-CA', tz)
  const saat = t.toLocaleTimeString('tr-TR', { ...tz, hour: '2-digit', minute: '2-digit' })
  const bugun = new Date()
  if (gunAnahtari(t) === gunAnahtari(bugun)) return `Bugün ${saat}`
  if (gunAnahtari(t) === gunAnahtari(new Date(bugun.getTime() - GUN))) return `Dün ${saat}`
  const fark = Math.floor((bugun.getTime() - t.getTime()) / GUN)
  if (fark < 7) return `${fark} gün önce`
  return t.toLocaleDateString('tr-TR', { ...tz, day: 'numeric', month: 'short', year: 'numeric' })
}

export function istanbulGunu(d: Date | string) {
  return new Date(d).toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })
}
