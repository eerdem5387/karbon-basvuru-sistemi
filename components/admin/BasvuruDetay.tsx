'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { AdminBasvuru } from '@/lib/admin-basvuru'
import { Ikon, Yukleniyor, basHarfler, telefonGoster, usePanel, type IkonAdi } from '@/components/admin/ui'

/** Belgenin tarih/saat/oturumu başvurudaki oturumdan gelir; admin yalnızca bu ek bilgileri girer */
type BelgeAlanlari = Pick<AdminBasvuru, 'sinavSalonu' | 'sinavAdresi' | 'digerNotlar'>

/**
 * Sağdan açılan başvuru detay paneli.
 * Klavye: Esc kapatır, ← / → önceki ve sonraki başvuruya geçer.
 */
export function BasvuruDetay({
  basvuru: b,
  konum,
  onceki,
  sonraki,
  onKapat,
  onGuncelle,
  ekle,
  arsivEylemi,
}: {
  basvuru: AdminBasvuru
  konum?: { sira: number; toplam: number }
  onceki?: () => void
  sonraki?: () => void
  onKapat: () => void
  onGuncelle: (g: Partial<AdminBasvuru> & { id: string }) => void
  ekle: (url: string) => string
  arsivEylemi?: { etiket: string; ikon: IkonAdi; fn: () => void }
}) {
  const { bildir } = usePanel()
  // Düzenlenen başvurunun id'si: başka başvuruya geçince düzenleme kendiliğinden kapanır
  const [belgeDuzenlenen, setBelgeDuzenlenen] = useState<string | null>(null)
  const belgeDuzenleniyor = belgeDuzenlenen === b.id
  const setBelgeDuzenleniyor = (v: boolean) => setBelgeDuzenlenen(v ? b.id : null)
  const kaydirRef = useRef<HTMLDivElement>(null)

  // Başvuru değişince en üste dön
  useEffect(() => {
    kaydirRef.current?.scrollTo({ top: 0 })
  }, [b.id])

  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      const hedef = e.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(hedef.tagName)) return
      if (document.querySelector('[role="alertdialog"]')) return
      if (e.key === 'Escape') onKapat()
      else if (e.key === 'ArrowLeft' && onceki) onceki()
      else if (e.key === 'ArrowRight' && sonraki) sonraki()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onKapat, onceki, sonraki])

  // Arka plan kaymasını kilitle
  useEffect(() => {
    const eski = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = eski
    }
  }, [])

  const kopyala = async (metin: string, ne: string) => {
    try {
      await navigator.clipboard.writeText(metin)
      bildir(`${ne} kopyalandı`)
    } catch {
      bildir('Kopyalanamadı', 'hata')
    }
  }

  const tarih = new Date(b.createdAt)
  const ekBilgiVar = !!(b.sinavSalonu || b.sinavAdresi || b.digerNotlar)

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal aria-labelledby="detay-baslik">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onKapat}
      />
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 320 }}
        className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-slate-50 shadow-2xl"
      >
        {/* Üst çubuk */}
        <div className="flex items-center gap-1 border-b border-slate-200 bg-white px-3 py-2.5">
          <button type="button" onClick={onKapat} className="btn-hayalet" aria-label="Kapat (Esc)" title="Kapat (Esc)">
            <Ikon ad="kapat" className="h-5 w-5" />
          </button>
          <div className="ml-auto flex items-center gap-1">
            {konum && (
              <span className="mr-1 text-xs text-slate-500 tabular-nums">
                {konum.sira} / {konum.toplam}
              </span>
            )}
            <button type="button" onClick={onceki} disabled={!onceki} className="btn-hayalet" aria-label="Önceki başvuru (←)" title="Önceki (←)">
              <Ikon ad="sol" className="h-4 w-4" />
            </button>
            <button type="button" onClick={sonraki} disabled={!sonraki} className="btn-hayalet" aria-label="Sonraki başvuru (→)" title="Sonraki (→)">
              <Ikon ad="sag" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div ref={kaydirRef} className="flex-1 overflow-y-auto">
          {/* Kimlik kartı */}
          <div className="border-b border-slate-200 bg-white px-6 pt-6 pb-5">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-lg font-bold text-white">
                {basHarfler(b.ogrenciAdSoyad)}
              </span>
              <div className="min-w-0">
                <h2 id="detay-baslik" className="text-xl font-bold tracking-tight text-slate-900">
                  {b.ogrenciAdSoyad}
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  {b.ogrenciSinifi} · {b.okul}
                </p>
                <button
                  type="button"
                  onClick={() => kopyala(b.ogrenciTc, 'TC kimlik no')}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 hover:bg-slate-200"
                  title="Kopyala"
                >
                  TC {b.ogrenciTc}
                  <Ikon ad="kopya" className="h-3.5 w-3.5 text-slate-400" />
                </button>
              </div>
            </div>

            {b.sinavSecimi && (
              <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4">
                <p className="text-xs font-semibold tracking-wide text-brand-700 uppercase">Başvurduğu sınav</p>
                <p className="mt-1 font-semibold text-brand-950">{b.sinavSecimi}</p>
                {b.oturum ? (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-brand-800">
                    <Ikon ad="takvim" className="h-4 w-4" />
                    {b.oturum}
                  </p>
                ) : (
                  b.sinavGunu &&
                  b.sinavGunu !== 'Belirtilmedi' && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-brand-800">
                      <Ikon ad="takvim" className="h-4 w-4" />
                      {b.sinavGunu}
                    </p>
                  )
                )}
              </div>
            )}
          </div>

          <div className="space-y-4 p-4 sm:p-6">
            {/* Veliler */}
            <Bolum baslik="Veliler" ikon="kullanici">
              <div className="grid gap-3 sm:grid-cols-2">
                <VeliKarti
                  kim="Anne"
                  ad={b.anneAdSoyad}
                  meslek={b.anneMeslek}
                  tel={b.anneCepTel}
                  durum={b.anneDurumu}
                  isAdresi={b.anneIsAdresi}
                  kopyala={kopyala}
                />
                <VeliKarti
                  kim="Baba"
                  ad={b.babaAdSoyad}
                  meslek={b.babaMeslek}
                  tel={b.babaCepTel}
                  durum={b.babaDurumu}
                  isAdresi={b.babaIsAdresi}
                  kopyala={kopyala}
                />
              </div>
            </Bolum>

            {/* Adres */}
            {(b.adresIlce || b.adresDetay) && (
              <Bolum baslik="Adres" ikon="konum">
                <p className="text-sm leading-relaxed text-slate-800">
                  {b.adresDetay}
                  {b.adresDetay && <br />}
                  <span className="text-slate-500">
                    {[b.adresMahalle, b.adresIlce, b.adresIl].filter(Boolean).join(', ')}
                  </span>
                </p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    [b.adresDetay, b.adresMahalle, b.adresIlce, b.adresIl].filter(Boolean).join(', ')
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-900"
                >
                  Haritada aç <Ikon ad="sag" className="h-3.5 w-3.5" />
                </a>
              </Bolum>
            )}

            {/* Sınav giriş belgesi */}
            <Bolum
                baslik="Sınav giriş belgesi"
                ikon="belge"
                sag={
                  !belgeDuzenleniyor && (
                    <button type="button" onClick={() => setBelgeDuzenleniyor(true)} className="btn-hayalet h-8 text-brand-700">
                      {ekBilgiVar ? 'Düzenle' : 'Ek bilgi ekle'}
                    </button>
                  )
                }
              >
                {belgeDuzenleniyor ? (
                  <BelgeFormu
                    basvuru={b}
                    ekle={ekle}
                    onIptal={() => setBelgeDuzenleniyor(false)}
                    onKaydet={(alanlar) => {
                      onGuncelle({ id: b.id, ...alanlar })
                      setBelgeDuzenleniyor(false)
                      bildir('Sınav giriş belgesi bilgileri kaydedildi')
                    }}
                  />
                ) : (
                  <div className="space-y-3 text-sm">
                    {b.sinavId || b.oturum || b.sinavTarihi ? (
                      <p className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-emerald-900 ring-1 ring-emerald-200">
                        <Ikon ad="bilgi" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>
                          Belge hazır. Tarih, saat ve oturum öğrencinin başvuruda seçtiği oturumdan alınır; adres
                          boşsa sınavın yeri gösterilir.
                        </span>
                      </p>
                    ) : (
                      <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-amber-900 ring-1 ring-amber-200">
                        <Ikon ad="bilgi" className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <span>Bu başvuru bir sınava bağlı değil; giriş belgesi oluşturulamaz.</span>
                      </p>
                    )}
                    {ekBilgiVar && (
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                        <Alan etiket="Salon" deger={b.sinavSalonu} />
                        <Alan etiket="Adres" deger={b.sinavAdresi} genis />
                        {b.digerNotlar && <Alan etiket="Notlar" deger={b.digerNotlar} genis />}
                      </dl>
                    )}
                  </div>
                )}
              </Bolum>

            {/* Kayıt */}
            <Bolum baslik="Kayıt bilgisi" ikon="bilgi">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <Alan
                  etiket="Başvuru zamanı"
                  deger={tarih.toLocaleString('tr-TR', {
                    timeZone: 'Europe/Istanbul',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                />
                <Alan etiket="Şube" deger={b.kurumSube} />
                {b.email && <Alan etiket="E-posta" deger={b.email} genis />}
              </dl>
            </Bolum>
          </div>
        </div>

        {arsivEylemi && (
          <div className="flex justify-end border-t border-slate-200 bg-white px-4 py-3">
            <button type="button" onClick={arsivEylemi.fn} className="btn-ikincil">
              <Ikon ad={arsivEylemi.ikon} className="h-4 w-4" />
              {arsivEylemi.etiket}
            </button>
          </div>
        )}
      </motion.aside>
    </div>
  )
}

function Bolum({ baslik, ikon, sag, children }: { baslik: string; ikon: IkonAdi; sag?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Ikon ad={ikon} className="h-4 w-4 text-slate-400" />
          {baslik}
        </h3>
        {sag}
      </div>
      {children}
    </section>
  )
}

function Alan({ etiket, deger, genis }: { etiket: string; deger?: string | null; genis?: boolean }) {
  return (
    <div className={genis ? 'col-span-2' : ''}>
      <dt className="text-xs text-slate-500">{etiket}</dt>
      <dd className="mt-0.5 font-medium break-words text-slate-900">{deger || <span className="text-slate-400">—</span>}</dd>
    </div>
  )
}

function VeliKarti({
  kim,
  ad,
  meslek,
  tel,
  durum,
  isAdresi,
  kopyala,
}: {
  kim: 'Anne' | 'Baba'
  ad: string
  meslek: string
  tel: string
  durum?: string
  isAdresi?: string
  kopyala: (m: string, ne: string) => void
}) {
  const telNo = tel ? `0${tel.replace(/^0/, '')}` : ''
  return (
    <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
      <p className="text-xs font-semibold text-slate-500">{kim}</p>
      <p className="mt-0.5 font-semibold text-slate-900">{ad || '—'}</p>
      {meslek && <p className="text-sm text-slate-600">{meslek}</p>}
      {durum && <p className="text-xs text-slate-500">{durum}</p>}
      {isAdresi && <p className="mt-1 text-xs text-slate-500">İş: {isAdresi}</p>}
      {tel && (
        <>
          <p className="mt-2 text-[15px] font-semibold text-slate-900 tabular-nums">{telefonGoster(tel)}</p>
          <div className="mt-2 grid grid-cols-[1fr_auto_auto] gap-1.5">
            <a
              href={`tel:${telNo}`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <Ikon ad="telefon" className="h-4 w-4" />
              Ara
            </a>
            <a
              href={`https://wa.me/90${tel.replace(/^0/, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-emerald-600 hover:bg-emerald-50"
              title="WhatsApp'tan yaz"
              aria-label={`${kim} için WhatsApp`}
            >
              <Ikon ad="mesaj" className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={() => kopyala(telNo, `${kim} telefonu`)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-500 hover:bg-slate-100"
              title="Kopyala"
              aria-label={`${kim} telefonunu kopyala`}
            >
              <Ikon ad="kopya" className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function BelgeFormu({
  basvuru,
  ekle,
  onIptal,
  onKaydet,
}: {
  basvuru: AdminBasvuru
  ekle: (url: string) => string
  onIptal: () => void
  onKaydet: (a: BelgeAlanlari) => void
}) {
  const { bildir } = usePanel()
  const [kaydediliyor, setKaydediliyor] = useState(false)
  const [v, setV] = useState<Record<keyof BelgeAlanlari, string>>({
    sinavSalonu: basvuru.sinavSalonu || '',
    sinavAdresi: basvuru.sinavAdresi || '',
    digerNotlar: basvuru.digerNotlar || '',
  })

  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    setKaydediliyor(true)
    try {
      const r = await fetch(ekle(`/api/admin/basvuru/${basvuru.id}/sinav-giris-belgesi`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(v),
      })
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'Kayıt başarısız')
      const bosIseNull = (s: string) => s.trim() || null
      onKaydet({
        sinavSalonu: bosIseNull(v.sinavSalonu),
        sinavAdresi: bosIseNull(v.sinavAdresi),
        digerNotlar: bosIseNull(v.digerNotlar),
      })
    } catch (err) {
      bildir(err instanceof Error ? err.message : 'Kayıt başarısız', 'hata')
    } finally {
      setKaydediliyor(false)
    }
  }

  const girdi = (k: keyof BelgeAlanlari, etiket: string, ph: string, genis = false) => (
    <label className={`block ${genis ? 'col-span-2' : ''}`}>
      <span className="mb-1 block text-xs font-semibold text-slate-600">{etiket}</span>
      <input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} placeholder={ph} className="panel-girdi" />
    </label>
  )

  return (
    <form onSubmit={kaydet} className="grid grid-cols-2 gap-3">
      <p className="col-span-2 text-xs text-slate-500">
        Hepsi isteğe bağlıdır. Tarih ve saat oturumdan otomatik gelir.
      </p>
      {girdi('sinavSalonu', 'Salon', 'Örn. Salon A', true)}
      {girdi('sinavAdresi', 'Sınav adresi', 'Boşsa sınavın yeri gösterilir', true)}
      <label className="col-span-2 block">
        <span className="mb-1 block text-xs font-semibold text-slate-600">Notlar</span>
        <textarea
          value={v.digerNotlar}
          onChange={(e) => setV({ ...v, digerNotlar: e.target.value })}
          rows={3}
          placeholder="Öğrenciye gösterilecek ek bilgiler"
          className="panel-girdi h-auto py-2"
        />
      </label>
      <div className="col-span-2 flex justify-end gap-2">
        <button type="button" onClick={onIptal} disabled={kaydediliyor} className="btn-ikincil">
          Vazgeç
        </button>
        <button type="submit" disabled={kaydediliyor} className="btn-birincil">
          {kaydediliyor && <Yukleniyor className="h-4 w-4" />}
          Kaydet
        </button>
      </div>
    </form>
  )
}
