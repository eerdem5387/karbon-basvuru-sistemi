'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AdminShell } from '@/components/admin/AdminShell'
import { useKarsilastirma } from '@/components/admin/SinavKarsilastirma'
import { Ikon, Yukleniyor } from '@/components/admin/ui'
import { guncelMi, gunFarki, okulSinifBirlestir, type OkulSinif, type SinavIstatistik } from '@/lib/karsilastirma'

// ---------------------------------------------------------------------------
// Sınıf renkleri ve kademeleri
// Her kademe bir renk ailesi: ilkokul mavi, ortaokul turuncu, lise yeşil; sınıf büyüdükçe ton koyulaşır.
// Aynı ailedeki tonlar yakın olduğundan sınıf yalnızca renkle anlatılmaz: dilimler sınıf sırasıyla
// dizilir ve beyaz boşlukla ayrılır, ipucu ile ısı haritası sayıları yazıyla verir.
// ---------------------------------------------------------------------------
const SINIF_RENK: Record<string, string> = {
  '3. Sınıf': '#93c5fd',
  '4. Sınıf': '#2680e0',
  '5. Sınıf': '#fbbf94',
  '6. Sınıf': '#f9924b',
  '7. Sınıf': '#dd661c',
  '8. Sınıf': '#a3470e',
  '9. Sınıf': '#7fdfc4',
  '10. Sınıf': '#0cb48f',
  '11. Sınıf': '#047857',
  '12. Sınıf': '#064e3b',
  Mezun: '#7c3aed',
}
const DIGER_RENK = '#94a3b8'
const renk = (s: string) => SINIF_RENK[s] ?? DIGER_RENK

const KADEMELER: { ad: string; kapsar: (n: number) => boolean }[] = [
  { ad: 'İlkokul', kapsar: (n) => n >= 1 && n <= 4 },
  { ad: 'Ortaokul', kapsar: (n) => n >= 5 && n <= 8 },
  { ad: 'Lise', kapsar: (n) => n >= 9 && n <= 12 },
]

/** "3. Sınıf" -> 3, "Mezun" -> 13, diğerleri en sona */
function sinifNo(s: string) {
  const n = parseInt(s, 10)
  if (!Number.isNaN(n)) return n
  return s === 'Mezun' ? 13 : 99
}
const kisaSinif = (s: string) => (Number.isNaN(parseInt(s, 10)) ? s : `${parseInt(s, 10)}.`)
const sayi = (n: number) => n.toLocaleString('tr-TR')

type Siralama = 'sayi' | 'ad' | 'ilce'
const TUM_GUNCEL = '__guncel__'

// ---------------------------------------------------------------------------
// Sayfa
// ---------------------------------------------------------------------------
export function BasvuruAnalizi() {
  const { veri, hata, yukleniyor, getir, sube } = useKarsilastirma()
  const sinavlar = useMemo(() => veri?.sinavlar ?? [], [veri])
  const guncelVar = sinavlar.some(guncelMi)

  const [sinavSecimi, setSinavSecimi] = useState(TUM_GUNCEL)
  const [ilce, setIlce] = useState('')
  const [siralama, setSiralama] = useState<Siralama>('sayi')
  const [gizli, setGizli] = useState<Set<string>>(new Set())

  // Güncel sınav yoksa (ya da seçilen sınav silindiyse) en yeni sınava geç
  const secim =
    sinavSecimi === TUM_GUNCEL ? (guncelVar ? TUM_GUNCEL : sinavlar[0]?.anahtar ?? '') : sinavSecimi
  const seciliSinavlar: SinavIstatistik[] =
    secim === TUM_GUNCEL ? sinavlar.filter(guncelMi) : sinavlar.filter((s) => s.anahtar === secim)

  const tumOkullar = useMemo(() => okulSinifBirlestir(seciliSinavlar.map((s) => s.okulSinif)), [seciliSinavlar])
  const ilceler = useMemo(
    () => [...new Set(tumOkullar.map((o) => o.ilce).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')),
    [tumOkullar]
  )
  const ilceGecerli = ilce && ilceler.includes(ilce) ? ilce : ''

  /** Seçimde başvurusu olan sınıflar */
  const siniflar = useMemo(() => {
    const k = new Set<string>()
    for (const o of tumOkullar) for (const s of Object.keys(o.siniflar)) k.add(s)
    return [...k].sort((a, b) => sinifNo(a) - sinifNo(b) || a.localeCompare(b, 'tr'))
  }, [tumOkullar])
  const gorunenSiniflar = siniflar.filter((s) => !gizli.has(s))

  /** Filtre ve gizlenen sınıflar uygulanmış, sıralanmış okullar */
  const okullar = useMemo(() => {
    const liste = tumOkullar
      .filter((o) => !ilceGecerli || o.ilce === ilceGecerli)
      .map((o) => ({ ...o, gorunen: gorunenSiniflar.reduce((t, s) => t + (o.siniflar[s] ?? 0), 0) }))
      .filter((o) => o.gorunen > 0)
    const ad = (a: OkulSinif, b: OkulSinif) => a.ad.localeCompare(b.ad, 'tr')
    if (siralama === 'ad') liste.sort(ad)
    else if (siralama === 'ilce') liste.sort((a, b) => a.ilce.localeCompare(b.ilce, 'tr') || b.gorunen - a.gorunen || ad(a, b))
    else liste.sort((a, b) => b.gorunen - a.gorunen || ad(a, b))
    return liste
  }, [tumOkullar, ilceGecerli, gorunenSiniflar, siralama])

  /** Filtrelenmiş okulların gün gün başvuru sayısı */
  const gunluk = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of okullar)
      for (const [gun, sinif, n] of o.gunluk) if (gorunenSiniflar.includes(sinif)) m.set(gun, (m.get(gun) ?? 0) + n)
    return m
  }, [okullar, gorunenSiniflar])

  /** İlçe dağılımı ilçe filtresinden etkilenmez; böylece ilçeler arasında geçilebilir */
  const ilceDagilimi = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of tumOkullar) {
      const n = gorunenSiniflar.reduce((t, s) => t + (o.siniflar[s] ?? 0), 0)
      if (n > 0) m.set(o.ilce, (m.get(o.ilce) ?? 0) + n)
    }
    return [...m.entries()].map(([ad, n]) => ({ ad, n })).sort((a, b) => b.n - a.n || a.ad.localeCompare(b.ad, 'tr'))
  }, [tumOkullar, gorunenSiniflar])

  const toplamBasvuru = okullar.reduce((t, o) => t + o.gorunen, 0)

  const sinifDegistir = (s: string) =>
    setGizli((g) => {
      const y = new Set(g)
      if (y.has(s)) y.delete(s)
      else if (siniflar.length - y.size > 1) y.add(s) // en az bir sınıf görünür kalır
      return y
    })

  return (
    <AdminShell
      baslik="Başvuru analizi"
      aciklama={
        <>
          <span className="font-medium text-slate-700">{sube} şubesi</span> · Okul ve sınıf düzeyine göre başvurular
        </>
      }
      eylemler={
        <button type="button" onClick={getir} disabled={yukleniyor} className="btn-ikincil">
          {yukleniyor ? <Yukleniyor className="h-4 w-4" /> : <Ikon ad="yenile" className="h-4 w-4" />}
          Yenile
        </button>
      }
    >
      {hata ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <Ikon ad="uyari" className="mx-auto h-10 w-10 text-rose-500" />
          <p className="mt-3 font-semibold text-rose-900">{hata}</p>
          <button type="button" onClick={getir} className="btn-ikincil mt-4">
            Tekrar dene
          </button>
        </div>
      ) : !veri ? (
        <div className="animate-pulse space-y-6">
          <div className="h-16 rounded-2xl border border-slate-200 bg-white" />
          <div className="h-[520px] rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* ------------------------- Filtreler ------------------------- */}
          <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:flex-wrap sm:items-end sm:p-5">
            <label className="block min-w-0 sm:w-80">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Sınav</span>
              <select value={secim} onChange={(e) => setSinavSecimi(e.target.value)} className="panel-girdi h-11 w-full">
                {guncelVar && <option value={TUM_GUNCEL}>Tüm güncel sınavlar</option>}
                {sinavlar.map((s) => (
                  <option key={s.anahtar} value={s.anahtar}>
                    {s.ad} · {sayi(s.toplam)} başvuru{guncelMi(s) ? '' : ' (geçmiş)'}
                  </option>
                ))}
              </select>
            </label>
            <label className="block min-w-0 sm:w-56">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Okulun ilçesi</span>
              <select value={ilceGecerli} onChange={(e) => setIlce(e.target.value)} className="panel-girdi h-11 w-full">
                <option value="">Tüm ilçeler</option>
                {ilceler.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-slate-500 sm:ml-auto sm:pb-3">
              {sayi(okullar.length)} okul · {sayi(toplamBasvuru)} başvuru
              {secim === TUM_GUNCEL ? ' · arşive alınanlar dahil' : ''}
            </p>
          </section>

          {okullar.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Ikon ad="grafik" className="h-7 w-7" />
              </span>
              <p className="mx-auto mt-4 max-w-sm text-sm text-slate-600">Seçime uygun başvuru bulunmuyor.</p>
            </div>
          ) : (
            <>
              <SutunGrafigi
                okullar={okullar}
                siniflar={siniflar}
                gizli={gizli}
                sinifDegistir={sinifDegistir}
                siralama={siralama}
                setSiralama={setSiralama}
              />
              <OzetKartlari okullar={okullar} siniflar={gorunenSiniflar} gunluk={gunluk} bugun={veri.bugun} guncel={seciliSinavlar.some(guncelMi)} />
              <GunlukGrafik gunluk={gunluk} />
              <div className="grid gap-6 lg:grid-cols-2">
                <Dagilim
                  baslik="Sınıflara göre dağılım"
                  aciklama="Başvuruların sınıf düzeylerine payı"
                  satirlar={gorunenSiniflar
                    .map((s) => ({ ad: s, n: okullar.reduce((t, o) => t + (o.siniflar[s] ?? 0), 0), renk: renk(s) }))
                    .filter((x) => x.n > 0)}
                />
                <Dagilim
                  baslik="Okulun ilçesine göre dağılım"
                  aciklama="Sayfayı bir ilçeyle sınırlamak için ilçeye tıklayın"
                  satirlar={ilceDagilimi}
                  secili={ilceGecerli}
                  sec={(i) => setIlce(i === ilceGecerli ? '' : i)}
                />
              </div>
              <IsiHaritasi okullar={okullar} siniflar={gorunenSiniflar} />
            </>
          )}
        </div>
      )}
    </AdminShell>
  )
}

// ---------------------------------------------------------------------------
// Sınıf düzeyi ve okula göre sütun grafiği (yığılmış / yan yana)
// ---------------------------------------------------------------------------
type GrafikOkul = OkulSinif & { gorunen: number }

const GRAFIK_Y = 340
const ETIKET_Y = 190
/** En yüksek sütunun üstündeki sayı için boşluk */
const UST_BOSLUK = 24

/** Eksen için yuvarlak üst sınır ve aralık: 52 -> 60 (20'şer) */
function eksen(enCok: number) {
  const ham = Math.max(1, enCok) / 3
  const kuvvet = 10 ** Math.floor(Math.log10(ham))
  const adim = [1, 2, 2.5, 5, 10].map((c) => c * kuvvet).find((c) => c >= ham) ?? 10 * kuvvet
  const adimTam = Math.max(1, Math.round(adim))
  const ust = Math.ceil(Math.max(1, enCok) / adimTam) * adimTam
  return { ust, adim: adimTam }
}

function SutunGrafigi({
  okullar,
  siniflar,
  gizli,
  sinifDegistir,
  siralama,
  setSiralama,
}: {
  okullar: GrafikOkul[]
  siniflar: string[]
  gizli: Set<string>
  sinifDegistir: (s: string) => void
  siralama: Siralama
  setSiralama: (s: Siralama) => void
}) {
  const [mod, setMod] = useState<'yigilmis' | 'yanyana'>('yigilmis')
  const [uzerinde, setUzerinde] = useState<string | null>(null)
  const [sabit, setSabit] = useState<string | null>(null)
  const kaydirma = useRef<HTMLDivElement>(null)
  const [kaydirmaVar, setKaydirmaVar] = useState(false)

  const gorunen = siniflar.filter((s) => !gizli.has(s))
  const enCok =
    mod === 'yigilmis'
      ? Math.max(0, ...okullar.map((o) => o.gorunen))
      : Math.max(0, ...okullar.flatMap((o) => gorunen.map((s) => o.siniflar[s] ?? 0)))
  const { ust, adim } = eksen(enCok)
  const cizgiler = Array.from({ length: ust / adim + 1 }, (_, i) => i * adim)

  // Sütun genişliği: yığılmışta sabit; yan yanada okulda bulunan sınıf sayısı kadar ince çubuk
  const sutunGenislik = (o: GrafikOkul) =>
    mod === 'yigilmis' ? 44 : Math.max(44, gorunen.filter((s) => o.siniflar[s]).length * 12 + 8)

  useEffect(() => {
    const el = kaydirma.current
    if (!el) return
    const kontrol = () => setKaydirmaVar(el.scrollWidth > el.clientWidth + 1)
    kontrol()
    const ro = new ResizeObserver(kontrol)
    ro.observe(el)
    return () => ro.disconnect()
  }, [okullar, mod])

  const odak = sabit ?? uzerinde
  const odakOkul = okullar.find((o) => o.anahtar === odak)

  // Legend: kademelere göre gruplanmış sınıf çipleri
  const kademeli = [
    ...KADEMELER.map((k) => ({ ad: k.ad, siniflar: siniflar.filter((s) => k.kapsar(sinifNo(s))) })),
    { ad: '', siniflar: siniflar.filter((s) => !KADEMELER.some((k) => k.kapsar(sinifNo(s)))) },
  ].filter((k) => k.siniflar.length > 0)

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Sınıf düzeyi ve okula göre başvurular</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Her sütun bir okul; renkler sınıf düzeyi. Ayrıntı için sütunun üzerine gelin, sabitlemek için tıklayın.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5 shadow-sm" role="radiogroup" aria-label="Grafik türü">
            {(
              [
                ['yigilmis', 'Yığılmış'],
                ['yanyana', 'Yan yana'],
              ] as const
            ).map(([k, ad]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={mod === k}
                onClick={() => setMod(k)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  mod === k ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ad}
              </button>
            ))}
          </div>
          <select
            value={siralama}
            onChange={(e) => setSiralama(e.target.value as Siralama)}
            className="panel-girdi h-10 w-auto"
            aria-label="Sıralama"
          >
            <option value="sayi">Başvuru sayısına göre</option>
            <option value="ad">Okul adına göre</option>
            <option value="ilce">İlçeye göre</option>
          </select>
        </div>
      </div>

      {/* Legend (tıklayınca sınıfı gizler/gösterir) */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {kademeli.map((k) => (
          <div key={k.ad || 'diger'} className="flex flex-wrap items-center gap-1.5">
            {k.ad && <span className="mr-0.5 text-sm text-slate-500">{k.ad}:</span>}
            {k.siniflar.map((s) => {
              const kapali = gizli.has(s)
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => sinifDegistir(s)}
                  aria-pressed={!kapali}
                  title={kapali ? `${s} göster` : `${s} gizle`}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-sm transition ${
                    kapali
                      ? 'border-dashed border-slate-300 text-slate-400'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: kapali ? 'transparent' : renk(s), boxShadow: kapali ? `inset 0 0 0 1.5px ${renk(s)}` : undefined }}
                  />
                  <span className={kapali ? 'line-through' : ''}>{kisaSinif(s)}</span>
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {/* Grafik */}
      <div className="relative mt-4 flex">
        {/* Y ekseni (kaydırmada sabit kalır) */}
        <div className="relative w-9 shrink-0" style={{ height: GRAFIK_Y + UST_BOSLUK }} aria-hidden>
          {cizgiler.map((c) => (
            <span
              key={c}
              className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-400 tabular-nums"
              style={{ top: UST_BOSLUK + GRAFIK_Y - (c / ust) * GRAFIK_Y }}
            >
              {c}
            </span>
          ))}
        </div>

        <div ref={kaydirma} className="relative grafik-kaydirma min-w-0 flex-1 overflow-x-auto pb-1" onMouseLeave={() => setUzerinde(null)}>
          <div className="relative" style={{ minWidth: '100%', width: 'max-content' }}>
            {/* Izgara */}
            <div className="pointer-events-none absolute inset-x-0" style={{ top: UST_BOSLUK, height: GRAFIK_Y }} aria-hidden>
              {cizgiler.map((c) => (
                <div
                  key={c}
                  className={`absolute inset-x-0 border-t ${c === 0 ? 'border-slate-300' : 'border-slate-100'}`}
                  style={{ top: GRAFIK_Y - (c / ust) * GRAFIK_Y }}
                />
              ))}
            </div>

            <ul className="relative flex gap-2 px-2" role="list" aria-label="Okullara göre başvurular">
              {okullar.map((o) => {
                const secili = odak === o.anahtar
                const soluk = odak !== null && !secili
                const parcalar = gorunen.filter((s) => o.siniflar[s])
                return (
                  <li
                    key={o.anahtar}
                    className="flex shrink-0 cursor-pointer flex-col items-center"
                    style={{ width: sutunGenislik(o) }}
                    onMouseEnter={() => setUzerinde(o.anahtar)}
                    onClick={() => setSabit((s) => (s === o.anahtar ? null : o.anahtar))}
                    aria-label={`${o.ad}: ${o.gorunen} başvuru`}
                  >
                    {/* Sütun alanı */}
                    <div className="relative flex w-full items-end justify-center" style={{ height: GRAFIK_Y + UST_BOSLUK }}>
                      {mod === 'yigilmis' ? (
                        <div
                          className="relative flex w-9 flex-col-reverse gap-[2px] transition-opacity"
                          style={{ height: (o.gorunen / ust) * GRAFIK_Y, opacity: soluk ? 0.35 : 1 }}
                        >
                          {parcalar.map((s, i) => (
                            <div
                              key={s}
                              className={i === parcalar.length - 1 ? 'rounded-t' : ''}
                              style={{ flexGrow: o.siniflar[s], flexBasis: 0, background: renk(s), minHeight: 2 }}
                            />
                          ))}
                          <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold text-slate-700 tabular-nums">
                            {o.gorunen}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-end gap-[2px] transition-opacity" style={{ opacity: soluk ? 0.35 : 1 }}>
                          {parcalar.map((s) => (
                            <div
                              key={s}
                              className="w-2.5 rounded-t-sm"
                              style={{ height: Math.max(2, ((o.siniflar[s] ?? 0) / ust) * GRAFIK_Y), background: renk(s) }}
                            />
                          ))}
                        </div>
                      )}
                      {secili && (
                        <div className="pointer-events-none absolute inset-x-[-4px] top-0 bottom-0 rounded-lg bg-slate-900/[0.04]" />
                      )}
                    </div>
                    {/* Okul adı (dikey) */}
                    <div className="flex w-full items-end justify-center pt-2 pb-2" style={{ height: ETIKET_Y }}>
                      <span
                        className={`truncate text-xs whitespace-nowrap ${secili ? 'font-semibold text-slate-900' : 'text-slate-600'}`}
                        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', maxHeight: ETIKET_Y - 16 }}
                        title={o.ad}
                      >
                        {o.ad}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        {/* İpucu */}
        {odakOkul && <Ipucu okul={odakOkul} siniflar={gorunen} sabit={sabit === odakOkul.anahtar} kapat={() => setSabit(null)} />}
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {sayi(okullar.length)} okul · {sayi(okullar.reduce((t, o) => t + o.gorunen, 0))} başvuru
        {kaydirmaVar ? ' · tüm okullar için grafiği yatay kaydırın' : ''}
      </p>
    </section>
  )
}

function Ipucu({
  okul,
  siniflar,
  sabit,
  kapat,
}: {
  okul: GrafikOkul
  siniflar: string[]
  sabit: boolean
  kapat: () => void
}) {
  const satirlar = siniflar.filter((s) => okul.siniflar[s])
  return (
    <div
      className={`absolute top-0 right-0 z-10 w-64 rounded-xl bg-white p-3 text-sm shadow-xl ring-1 ring-slate-200 ${
        sabit ? '' : 'pointer-events-none'
      }`}
      role="status"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{okul.ad}</p>
          {okul.ilce && <p className="text-xs text-slate-500">{okul.ilce}</p>}
        </div>
        {sabit && (
          <button type="button" onClick={kapat} className="-mt-1 -mr-1 rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Kapat">
            <Ikon ad="kapat" className="h-4 w-4" />
          </button>
        )}
      </div>
      <ul className="mt-2 space-y-1">
        {satirlar.map((s) => (
          <li key={s} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-slate-600">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: renk(s) }} />
              {s}
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">{okul.siniflar[s]}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
        <span>Toplam</span>
        <span className="tabular-nums">{okul.gorunen}</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Özet kartları
// ---------------------------------------------------------------------------
const yuzde = (n: number, toplam: number) => {
  const y = toplam ? (n / toplam) * 100 : 0
  return y > 0 && y < 0.5 ? '<%1' : `%${Math.round(y)}`
}
const gunTarihi = (gun: string) => new Date(`${gun}T00:00:00Z`)
const gunEkle = (gun: string, n: number) => new Date(gunTarihi(gun).getTime() + n * 86_400_000).toISOString().slice(0, 10)
const kisaGun = (gun: string) => gunTarihi(gun).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const uzunGun = (gun: string) =>
  gunTarihi(gun).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long', timeZone: 'UTC' })

function OzetKartlari({
  okullar,
  siniflar,
  gunluk,
  bugun,
  guncel,
}: {
  okullar: GrafikOkul[]
  siniflar: string[]
  gunluk: Map<string, number>
  bugun: string
  guncel: boolean
}) {
  const toplam = okullar.reduce((t, o) => t + o.gorunen, 0)
  const enOkul = okullar.reduce((a, b) => (b.gorunen > a.gorunen ? b : a))
  const [enSinif, enSinifSayi] = siniflar
    .map((s): [string, number] => [s, okullar.reduce((t, o) => t + (o.siniflar[s] ?? 0), 0)])
    .reduce((a, b) => (b[1] > a[1] ? b : a))
  const ilk5 = okullar
    .map((o) => o.gorunen)
    .sort((a, b) => b - a)
    .slice(0, 5)
    .reduce((t, n) => t + n, 0)

  let son7 = 0
  let onceki7 = 0
  let enGun = ''
  for (const [gun, n] of gunluk) {
    const once = gunFarki(gun, bugun)
    if (once >= 0 && once < 7) son7 += n
    else if (once >= 7 && once < 14) onceki7 += n
    if (!enGun || n > (gunluk.get(enGun) ?? 0)) enGun = gun
  }

  const kartlar = [
    {
      ad: 'Başvuru gelen okul',
      deger: sayi(okullar.length),
      not:
        okullar.length > 5
          ? `İlk 5 okulun payı ${yuzde(ilk5, toplam)}`
          : `Okul başına ortalama ${(toplam / okullar.length).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} başvuru`,
    },
    { ad: 'En çok başvuru gelen okul', deger: enOkul.ad, not: `${sayi(enOkul.gorunen)} başvuru · ${yuzde(enOkul.gorunen, toplam)}` },
    { ad: 'En çok başvuru gelen sınıf', deger: enSinif, not: `${sayi(enSinifSayi)} başvuru · ${yuzde(enSinifSayi, toplam)}` },
    guncel
      ? { ad: 'Son 7 gün', deger: `${sayi(son7)} başvuru`, not: `Önceki 7 gün: ${sayi(onceki7)}` }
      : { ad: 'En yoğun gün', deger: enGun ? kisaGun(enGun) : '—', not: `${sayi(gunluk.get(enGun) ?? 0)} başvuru` },
  ]

  return (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kartlar.map((k) => (
        <div key={k.ad} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <dt className="text-sm text-slate-500">{k.ad}</dt>
          <dd className="mt-1 line-clamp-2 text-xl font-semibold text-slate-900" title={k.deger}>
            {k.deger}
          </dd>
          <dd className="mt-1 text-xs text-slate-500">{k.not}</dd>
        </div>
      ))}
    </dl>
  )
}

// ---------------------------------------------------------------------------
// Zamana göre başvurular (günlük; uzun aralıkta haftalık)
// ---------------------------------------------------------------------------
const ZAMAN_Y = 180

function GunlukGrafik({ gunluk }: { gunluk: Map<string, number> }) {
  const [uzerinde, setUzerinde] = useState<string | null>(null)
  const gunler = [...gunluk.keys()].sort()
  const ilk = gunler[0]
  const son = gunler[gunler.length - 1]
  const haftalik = gunFarki(ilk, son) > 62
  // Haftalıkta dilimler pazartesi başlar
  const haftaBasi = (g: string) => gunEkle(g, -((gunTarihi(g).getUTCDay() + 6) % 7))
  const adimGun = haftalik ? 7 : 1
  const dilimler: { bas: string; n: number }[] = []
  for (let g = haftalik ? haftaBasi(ilk) : ilk; g <= son; g = gunEkle(g, adimGun)) {
    let n = 0
    for (let i = 0; i < adimGun; i++) n += gunluk.get(gunEkle(g, i)) ?? 0
    dilimler.push({ bas: g, n })
  }
  const { ust, adim } = eksen(Math.max(...dilimler.map((d) => d.n)))
  const cizgiler = Array.from({ length: ust / adim + 1 }, (_, i) => i * adim)
  const etiketAraligi = Math.ceil(dilimler.length / 10)
  const dilimAdi = (bas: string) => (haftalik ? `${kisaGun(bas)} – ${kisaGun(gunEkle(bas, 6))} haftası` : uzunGun(bas))
  const odak = dilimler.find((d) => d.bas === uzerinde)

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Zamana göre başvurular</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {haftalik ? 'Her sütun bir hafta.' : 'Her sütun bir gün.'} Sayı için sütunun üzerine gelin.
          </p>
        </div>
        <p className="min-h-5 text-sm text-slate-600" role="status">
          {odak && (
            <>
              {dilimAdi(odak.bas)}: <span className="font-semibold text-slate-900">{sayi(odak.n)} başvuru</span>
            </>
          )}
        </p>
      </div>
      <div className="mt-4 flex">
        <div className="relative w-9 shrink-0" style={{ height: ZAMAN_Y }} aria-hidden>
          {cizgiler.map((c) => (
            <span
              key={c}
              className="absolute right-2 -translate-y-1/2 text-[11px] text-slate-400 tabular-nums"
              style={{ top: ZAMAN_Y - (c / ust) * ZAMAN_Y }}
            >
              {c}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1 pb-6">
          <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: ZAMAN_Y }} aria-hidden>
            {cizgiler.map((c) => (
              <div
                key={c}
                className={`absolute inset-x-0 border-t ${c === 0 ? 'border-slate-300' : 'border-slate-100'}`}
                style={{ top: ZAMAN_Y - (c / ust) * ZAMAN_Y }}
              />
            ))}
          </div>
          <ul className="relative flex" role="list" onMouseLeave={() => setUzerinde(null)}>
            {dilimler.map((d, i) => (
              <li
                key={d.bas}
                className="relative flex min-w-0 flex-1 items-end justify-center px-px"
                style={{ height: ZAMAN_Y }}
                onMouseEnter={() => setUzerinde(d.bas)}
                onClick={() => setUzerinde(d.bas)}
                aria-label={`${dilimAdi(d.bas)}: ${d.n} başvuru`}
              >
                <div
                  className={`w-full max-w-9 rounded-t transition-colors ${uzerinde === d.bas ? 'bg-brand-600' : 'bg-brand-500'}`}
                  style={{ height: d.n ? Math.max(2, (d.n / ust) * ZAMAN_Y) : 0 }}
                />
                {i % etiketAraligi === 0 && (
                  <span
                    className={`absolute top-full left-1/2 mt-1.5 -translate-x-1/2 text-[11px] whitespace-nowrap text-slate-500 ${
                      (i / etiketAraligi) % 2 ? 'hidden sm:block' : ''
                    }`}
                    aria-hidden
                  >
                    {kisaGun(d.bas)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Yatay çubuklu dağılım (sınıf, ilçe)
// ---------------------------------------------------------------------------
function Dagilim({
  baslik,
  aciklama,
  satirlar,
  secili,
  sec,
}: {
  baslik: string
  aciklama: string
  satirlar: { ad: string; n: number; renk?: string }[]
  secili?: string
  sec?: (ad: string) => void
}) {
  const toplam = satirlar.reduce((t, x) => t + x.n, 0)
  const enCok = Math.max(1, ...satirlar.map((x) => x.n))
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-base font-semibold text-slate-900">{baslik}</h2>
      <p className="mt-0.5 text-sm text-slate-500">{aciklama}</p>
      <ul className="mt-4 space-y-1">
        {satirlar.map((x) => {
          const icerik = (
            <>
              <span className="w-24 shrink-0 truncate text-left text-slate-700 sm:w-32" title={x.ad || undefined}>
                {x.ad || 'İlçe bilgisi yok'}
              </span>
              <span className="h-4 min-w-0 flex-1">
                <span
                  className={`block h-full rounded-r ${x.renk ? '' : 'bg-brand-500'}`}
                  style={{ width: `${(x.n / enCok) * 100}%`, minWidth: 2, background: x.renk }}
                />
              </span>
              <span className="w-10 shrink-0 text-right font-semibold text-slate-900 tabular-nums">{sayi(x.n)}</span>
              <span className="w-10 shrink-0 text-right text-xs text-slate-500 tabular-nums">{yuzde(x.n, toplam)}</span>
            </>
          )
          const sinif = 'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition'
          return (
            <li key={x.ad}>
              {sec && x.ad ? (
                <button
                  type="button"
                  onClick={() => sec(x.ad)}
                  aria-pressed={secili === x.ad}
                  className={`${sinif} hover:bg-slate-50 ${secili === x.ad ? 'bg-slate-100' : ''} ${
                    secili && secili !== x.ad ? 'opacity-50' : ''
                  }`}
                >
                  {icerik}
                </button>
              ) : (
                <div className={`${sinif} ${secili ? 'opacity-50' : ''}`}>{icerik}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Okullara göre sınıf bazında başvurular (ısı haritası)
// ---------------------------------------------------------------------------
// Tek renk (marka mavisi) açıktan koyuya 7 basamak
const ISI_BASAMAK = ['#e6f6f6', '#c4eaeb', '#93d6d8', '#5dbcc0', '#2f9da3', '#1b7b83', '#134f56']
const BEYAZ_YAZI_BASAMAGI = 3 // bu basamaktan itibaren hücre yazısı beyaz

function IsiHaritasi({ okullar, siniflar }: { okullar: GrafikOkul[]; siniflar: string[] }) {
  const [hepsi, setHepsi] = useState(false)
  const SINIR = 15
  const enCok = Math.max(1, ...okullar.flatMap((o) => siniflar.map((s) => o.siniflar[s] ?? 0)))
  // Doğrusal ölçek: en yüksek hücre en koyu basamak
  const basamak = (n: number) => Math.min(ISI_BASAMAK.length - 1, Math.max(0, Math.ceil((n / enCok) * ISI_BASAMAK.length) - 1))
  const gorunen = hepsi ? okullar : okullar.slice(0, SINIR)

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Okullara göre sınıf bazında başvurular</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Yatay eksen sınıf, dikey eksen okul. Renk koyulaştıkça başvuru sayısı artar.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500" aria-hidden>
          Az
          {ISI_BASAMAK.map((c) => (
            <span key={c} className="h-3 w-5 rounded" style={{ background: c }} />
          ))}
          Çok
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1 px-3 pb-3 text-sm" style={{ minWidth: 260 + siniflar.length * 64 }}>
          <thead>
            <tr className="text-xs font-semibold text-slate-500">
              <th scope="col" className="px-2 py-2 text-left font-semibold">
                Okul
              </th>
              {siniflar.map((s) => (
                <th key={s} scope="col" className="w-16 px-1 py-2 text-center font-semibold">
                  {kisaSinif(s)}
                </th>
              ))}
              <th scope="col" className="w-20 px-2 py-2 text-center font-semibold text-slate-700">
                Toplam
              </th>
            </tr>
          </thead>
          <tbody>
            {gorunen.map((o) => (
              <tr key={o.anahtar}>
                <th scope="row" className="max-w-[18rem] px-2 py-1.5 text-left font-normal">
                  <p className="truncate text-slate-800" title={o.ad}>
                    {o.ad}
                  </p>
                  {o.ilce && <p className="text-xs text-slate-500">{o.ilce}</p>}
                </th>
                {siniflar.map((s) => {
                  const n = o.siniflar[s] ?? 0
                  const b = n ? basamak(n) : -1
                  return (
                    <td
                      key={s}
                      className="h-11 rounded-md text-center font-semibold tabular-nums"
                      style={{
                        background: n ? ISI_BASAMAK[b] : '#f8fafc',
                        color: b >= BEYAZ_YAZI_BASAMAGI ? '#ffffff' : '#134f56',
                      }}
                      title={n ? `${o.ad} · ${s}: ${n} başvuru` : undefined}
                    >
                      {n || ''}
                    </td>
                  )
                })}
                <td className="text-center font-bold text-slate-900 tabular-nums">{o.gorunen}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-xs font-semibold text-slate-600">
              <th scope="row" className="px-2 pt-2 text-left">
                Toplam
              </th>
              {siniflar.map((s) => (
                <td key={s} className="pt-2 text-center tabular-nums">
                  {sayi(okullar.reduce((t, o) => t + (o.siniflar[s] ?? 0), 0))}
                </td>
              ))}
              <td className="pt-2 text-center text-sm font-bold text-slate-900 tabular-nums">
                {sayi(okullar.reduce((t, o) => t + o.gorunen, 0))}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      {okullar.length > SINIR && (
        <div className="border-t border-slate-100 px-4 py-3 text-center sm:px-5">
          <button type="button" onClick={() => setHepsi((h) => !h)} className="btn-hayalet h-9 text-sm">
            {hepsi ? 'Daha az göster' : `Tüm okulları göster (${okullar.length})`}
          </button>
        </div>
      )}
    </section>
  )
}
