'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AdminShell } from '@/components/admin/AdminShell'
import { useAdminSube } from '@/components/admin/useAdminSube'
import { Ikon, Yukleniyor } from '@/components/admin/ui'
import {
  ayniNoktadaSayi,
  birikimliEgri,
  DURUM_ETIKET,
  gunFarki,
  guncelMi,
  kalanGun,
  varsayilanCift,
  yuzdeDegisim,
  type KarsilastirmaYaniti,
  type SinavDurumu,
  type SinavIstatistik,
} from '@/lib/karsilastirma'

// İki sınavın renkleri: A (güncel) marka rengi, B (karşılaştırılan) kehribar
const RENK_A = '#23999f'
const RENK_B = '#f59e0b'

const sayi = (n: number) => n.toLocaleString('tr-TR')

function tarihYaz(iso: string | null, uzun = false) {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: uzun ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

const sinavTarihi = (s: SinavIstatistik) => s.tarihMetni || (s.tarih ? tarihYaz(s.tarih, true) : 'Tarih yok')

// ---------------------------------------------------------------------------
// Veri
// ---------------------------------------------------------------------------
export function useKarsilastirma() {
  const { status, sube, ekle } = useAdminSube()
  const [veri, setVeri] = useState<KarsilastirmaYaniti | null>(null)
  const [hata, setHata] = useState('')
  const [yukleniyor, setYukleniyor] = useState(true)

  const getir = useCallback(async () => {
    setYukleniyor(true)
    setHata('')
    try {
      const r = await fetch(ekle('/api/admin/karsilastirma'), { cache: 'no-store' })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Karşılaştırma verileri alınamadı')
      setVeri(d as KarsilastirmaYaniti)
    } catch (e) {
      setHata(e instanceof Error ? e.message : 'Karşılaştırma verileri alınamadı')
    } finally {
      setYukleniyor(false)
    }
    // ekle, sube'den türetildiği için sube yeterli
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sube])

  useEffect(() => {
    if (status === 'authenticated' && sube) getir()
  }, [status, sube, getir])

  return { veri, hata, yukleniyor, getir, sube, ekle }
}

/** İki sınavın karşılaştırmasında kullanılan özet değerler */
function ciftOzeti(a: SinavIstatistik, b: SinavIstatistik, bugun: string) {
  const kalan = kalanGun(a, bugun)
  // A'nın sınavı henüz yapılmadıysa B'nin aynı noktadaki (sınava aynı gün kala) başvuru sayısı
  const ayniNokta = kalan !== null && kalan >= 0 ? ayniNoktadaSayi(b, kalan) : null
  const ortak = a.ortak[b.anahtar] ?? 0
  return { kalan, ayniNokta, ortak }
}

// ---------------------------------------------------------------------------
// Arşiv sekmeleri (karşılaştırma / arşive alınan başvurular)
// ---------------------------------------------------------------------------
export function ArsivSekmeleri({ aktif }: { aktif: 'karsilastirma' | 'liste' }) {
  const { ekle } = useAdminSube()
  const sekmeler = [
    { id: 'karsilastirma', ad: 'Sınav karşılaştırması', ikon: 'grafik', href: ekle('/admin/arsiv') },
    { id: 'liste', ad: 'Arşive alınan başvurular', ikon: 'arsiv', href: ekle('/admin/arsiv?gorunum=liste') },
  ] as const
  return (
    <nav className="mb-6 flex gap-1 rounded-xl bg-slate-200/60 p-1 sm:inline-flex" aria-label="Arşiv bölümleri">
      {sekmeler.map((s) => {
        const secili = s.id === aktif
        return (
          <Link
            key={s.id}
            href={s.href}
            aria-current={secili ? 'page' : undefined}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition sm:flex-none sm:px-4 ${
              secili ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Ikon ad={s.ikon} className="h-4 w-4 shrink-0" />
            <span className="truncate">{s.ad}</span>
          </Link>
        )
      })}
    </nav>
  )
}

// ---------------------------------------------------------------------------
// Tam sayfa: Arşiv > Sınav karşılaştırması
// ---------------------------------------------------------------------------
export function SinavKarsilastirma() {
  const { veri, hata, yukleniyor, getir, sube } = useKarsilastirma()
  const [secim, setSecim] = useState<{ a: string; b: string } | null>(null)

  const sinavlar = useMemo(() => veri?.sinavlar ?? [], [veri])
  const varsayilan = useMemo(() => varsayilanCift(sinavlar), [sinavlar])
  const bul = (k?: string) => sinavlar.find((s) => s.anahtar === k)
  const a = bul(secim?.a) ?? varsayilan.a
  const b = bul(secim?.b) ?? varsayilan.b
  const sec = (taraf: 'a' | 'b', anahtar: string) =>
    setSecim({ a: a?.anahtar ?? '', b: b?.anahtar ?? '', [taraf]: anahtar })

  return (
    <AdminShell
      baslik="Arşiv"
      aciklama={
        <>
          <span className="font-medium text-slate-700">{sube} şubesi</span> · Güncel ve geçmiş sınav başvurularının
          karşılaştırması
        </>
      }
      eylemler={
        <button type="button" onClick={getir} disabled={yukleniyor} className="btn-ikincil">
          {yukleniyor ? <Yukleniyor className="h-4 w-4" /> : <Ikon ad="yenile" className="h-4 w-4" />}
          Yenile
        </button>
      }
    >
      <ArsivSekmeleri aktif="karsilastirma" />

      {hata ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <Ikon ad="uyari" className="mx-auto h-10 w-10 text-rose-500" />
          <p className="mt-3 font-semibold text-rose-900">{hata}</p>
          <button type="button" onClick={getir} className="btn-ikincil mt-4">
            Tekrar dene
          </button>
        </div>
      ) : !veri ? (
        <Iskelet />
      ) : sinavlar.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Ikon ad="grafik" className="h-7 w-7" />
          </span>
          <p className="mx-auto mt-4 max-w-sm text-sm text-slate-600">
            Bu şubede henüz sınav ya da başvuru yok. Sınavlara başvuru geldikçe karşılaştırma burada görünecek.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* ------------------------- Seçim ------------------------- */}
          <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto_1fr] sm:items-end sm:p-5">
            <SinavSecici etiket="Sınav" renk={RENK_A} sinavlar={sinavlar} deger={a?.anahtar} degistir={(k) => sec('a', k)} />
            <button
              type="button"
              onClick={() => a && b && setSecim({ a: b.anahtar, b: a.anahtar })}
              disabled={!a || !b}
              className="btn-hayalet mx-auto h-10 w-10 px-0"
              title="Yer değiştir"
              aria-label="Sınavların yerini değiştir"
            >
              <span className="rotate-90 sm:rotate-0">⇄</span>
            </button>
            <SinavSecici
              etiket="Karşılaştırılan sınav"
              renk={RENK_B}
              sinavlar={sinavlar}
              deger={b?.anahtar}
              degistir={(k) => sec('b', k)}
              bosEtiket="Karşılaştırılacak sınav yok"
            />
          </section>

          {a && !b && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
              Karşılaştırma için en az iki sınav gerekir. Bir sınavı “Geçmişe al” yaptığınızda ya da yeni bir sınav
              eklediğinizde burada yan yana görebilirsiniz.
            </p>
          )}

          {a && b && <CiftDetayi a={a} b={b} bugun={veri.bugun} />}

          {/* ------------------------- Tüm sınavlar ------------------------- */}
          <TumSinavlar sinavlar={sinavlar} a={a} b={b} sec={sec} />
        </div>
      )}
    </AdminShell>
  )
}

function SinavSecici({
  etiket,
  renk,
  sinavlar,
  deger,
  degistir,
  bosEtiket,
}: {
  etiket: string
  renk: string
  sinavlar: SinavIstatistik[]
  deger?: string
  degistir: (k: string) => void
  bosEtiket?: string
}) {
  const gruplar: [string, SinavIstatistik[]][] = [
    ['Güncel sınavlar', sinavlar.filter(guncelMi)],
    ['Geçmiş sınavlar', sinavlar.filter((s) => s.durum === 'gecmis')],
    ['Eski sistem', sinavlar.filter((s) => s.durum === 'eski')],
  ]
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-600">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: renk }} />
        {etiket}
      </span>
      <select value={deger ?? ''} onChange={(e) => degistir(e.target.value)} className="panel-girdi h-11 w-full">
        {!deger && <option value="">{bosEtiket ?? 'Sınav seçiniz'}</option>}
        {gruplar
          .filter(([, l]) => l.length > 0)
          .map(([grup, l]) => (
            <optgroup key={grup} label={grup}>
              {l.map((s) => (
                <option key={s.anahtar} value={s.anahtar}>
                  {s.ad} · {sinavTarihi(s)} · {sayi(s.toplam)} başvuru
                </option>
              ))}
            </optgroup>
          ))}
      </select>
    </label>
  )
}

// ---------------------------------------------------------------------------
// İki sınavın yan yana karşılaştırması
// ---------------------------------------------------------------------------
function CiftDetayi({ a, b, bugun }: { a: SinavIstatistik; b: SinavIstatistik; bugun: string }) {
  const { kalan, ayniNokta, ortak } = ciftOzeti(a, b, bugun)
  const toplamFark = yuzdeDegisim(a.toplam, b.toplam)

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        <KarsiKart
          etiket="Toplam başvuru"
          a={a.toplam}
          b={b.toplam}
          alt={<Degisim yuzde={toplamFark} metin={`${b.ad} sınavına göre`} />}
        />
        {ayniNokta !== null ? (
          <KarsiKart
            etiket={kalan === 0 ? 'Sınav günü itibarıyla' : `Sınava ${kalan} gün kala`}
            a={a.toplam}
            b={ayniNokta}
            alt={<Degisim yuzde={yuzdeDegisim(a.toplam, ayniNokta)} metin="aynı noktadaki başvuruya göre" />}
          />
        ) : (
          <BilgiKart
            etiket="Aynı noktada"
            deger="—"
            alt={
              !a.tarih || !b.tarih
                ? 'Eski sistem kayıtlarında sınav tarihi olmadığından hesaplanamaz'
                : 'Sınav yapıldı; toplamlar karşılaştırılıyor'
            }
          />
        )}
        <BilgiKart
          etiket="İki sınava da başvuran"
          deger={sayi(ortak)}
          alt={
            b.toplam > 0
              ? `${b.ad} öğrencilerinin %${Math.round((ortak / Math.max(1, b.toplam)) * 100)}'i (TC kimlik no ile)`
              : 'TC kimlik no ile eşleştirilir'
          }
        />
        <BilgiKart
          etiket={kalan === null ? 'Sınav tarihi' : kalan > 0 ? 'Sınava kalan' : kalan === 0 ? 'Sınav' : 'Sınav yapıldı'}
          deger={kalan === null ? '—' : kalan > 0 ? `${kalan} gün` : kalan === 0 ? 'Bugün' : `${-kalan} gün önce`}
          alt={`${a.ad} · ${sinavTarihi(a)}`}
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <BolumBasligi
          baslik="Başvuruların sınava kalan güne göre birikimi"
          aciklama="Her iki sınavda da sınav gününe kaç gün kala kaç başvuru toplandığını gösterir."
        />
        <BirikimGrafigi a={a} b={b} bugun={bugun} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <BolumBasligi baslik="Sınıf dağılımı" />
          <IkiliCubuklar a={a.siniflar} b={b.siniflar} sirali />
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <BolumBasligi baslik="İlçe dağılımı" aciklama="Öğrencinin adresine göre, en çok başvuru gelen ilçeler" />
          <IkiliCubuklar a={a.ilceler} b={b.ilceler} sinir={10} />
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <BolumBasligi baslik="En çok başvuru gelen okullar" />
          <IkiliCubuklar a={a.okullar} b={b.okullar} sinir={10} />
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <BolumBasligi baslik="Oturumlar" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {[
              [a, RENK_A],
              [b, RENK_B],
            ].map(([s, renk]) => {
              const sinav = s as SinavIstatistik
              return (
                <div key={sinav.anahtar} className="min-w-0">
                  <p className="mb-2 flex items-center gap-2 truncate text-xs font-semibold text-slate-600">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: renk as string }} />
                    <span className="truncate">{sinav.ad}</span>
                  </p>
                  {sinav.oturumlar.length === 0 ? (
                    <p className="text-sm text-slate-400">Oturum bilgisi yok</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
                      {sinav.oturumlar.map(([o, n]) => (
                        <li key={o} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                          <span className="truncate text-slate-700">{o}</span>
                          <span className="font-semibold text-slate-900 tabular-nums">{sayi(n)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </>
  )
}

function BolumBasligi({ baslik, aciklama }: { baslik: string; aciklama?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-sm font-semibold text-slate-900">{baslik}</h2>
      {aciklama && <p className="mt-0.5 text-xs text-slate-500">{aciklama}</p>}
    </div>
  )
}

function Degisim({ yuzde, metin }: { yuzde: number | null; metin: string }) {
  if (yuzde === null) return <span className="text-slate-500">Karşılaştırılan sınavda başvuru yok</span>
  return (
    <span className={yuzde >= 0 ? 'font-medium text-emerald-600' : 'font-medium text-rose-600'}>
      {yuzde >= 0 ? '▲' : '▼'} %{Math.abs(yuzde)} <span className="font-normal text-slate-500">{metin}</span>
    </span>
  )
}

function KarsiKart({ etiket, a, b, alt }: { etiket: string; a: number; b: number; alt?: React.ReactNode }) {
  const enCok = Math.max(1, a, b)
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="truncate text-xs font-semibold text-slate-500 sm:text-sm">{etiket}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">{sayi(a)}</p>
        <p className="text-sm text-slate-500 tabular-nums">/ {sayi(b)}</p>
      </div>
      <div className="mt-2 space-y-1" aria-hidden>
        <div className="h-1.5 rounded-full" style={{ width: `${(a / enCok) * 100}%`, background: RENK_A, minWidth: 4 }} />
        <div className="h-1.5 rounded-full" style={{ width: `${(b / enCok) * 100}%`, background: RENK_B, minWidth: 4 }} />
      </div>
      {alt && <div className="mt-2 text-xs">{alt}</div>}
    </div>
  )
}

function BilgiKart({ etiket, deger, alt }: { etiket: string; deger: string; alt?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="truncate text-xs font-semibold text-slate-500 sm:text-sm">{etiket}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">{deger}</p>
      {alt && <p className="mt-2 line-clamp-2 text-xs text-slate-500">{alt}</p>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Birikim grafiği (sınava kalan güne göre)
// ---------------------------------------------------------------------------
function BirikimGrafigi({
  a,
  b,
  bugun,
  kompakt = false,
}: {
  a: SinavIstatistik
  b: SinavIstatistik
  bugun: string
  kompakt?: boolean
}) {
  const [imlec, setImlec] = useState<number | null>(null)

  // Gösterilecek gün aralığı: iki sınavın ilk başvurusundan sınav gününe kadar (14–120 gün)
  const aralik = useMemo(() => {
    let en = 14
    for (const s of [a, b]) {
      if (s.tarih && s.gunluk.length) en = Math.max(en, gunFarki(s.gunluk[0][0], s.tarih))
    }
    return Math.min(120, en)
  }, [a, b])

  const egriA = birikimliEgri(a, aralik)
  const egriB = birikimliEgri(b, aralik)
  const kalanA = kalanGun(a, bugun)
  // Sınavı henüz yapılmamış sınavın eğrisi bugünde biter
  const kesA = egriA && kalanA !== null && kalanA > 0 ? egriA.slice(0, Math.max(1, aralik - Math.min(kalanA, aralik) + 1)) : egriA

  if (!egriA && !egriB) {
    return (
      <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
        Seçilen sınavların tarihi olmadığından (eski sistem kayıtları) grafik çizilemiyor.
      </p>
    )
  }

  const enCok = Math.max(1, ...(kesA ?? [0]), ...(egriB ?? [0]))
  const G = 600
  const Y = kompakt ? 120 : 220
  const x = (i: number) => (i / aralik) * G
  const y = (n: number) => Y - (n / enCok) * (Y - 8)
  const yol = (e: number[]) => e.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(n).toFixed(1)}`).join(' ')
  const alan = (e: number[]) => `${yol(e)} L${x(e.length - 1).toFixed(1)},${Y} L0,${Y} Z`

  const bugunIndeks = kalanA !== null && kalanA > 0 && kalanA <= aralik ? aralik - kalanA : null
  const yEtiketleri = [enCok, Math.round(enCok / 2), 0]
  const xEtiketleri = [aralik, Math.round((aralik * 2) / 3), Math.round(aralik / 3), 0]

  const hareket = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const oran = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    setImlec(Math.round(oran * aralik))
  }

  const ipucu = imlec !== null && (
    <div
      className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
      style={{ left: `${Math.min(88, Math.max(12, (imlec / aralik) * 100))}%` }}
    >
      <p className="font-semibold">{aralik - imlec === 0 ? 'Sınav günü' : `Sınava ${aralik - imlec} gün kala`}</p>
      {kesA && imlec < kesA.length && (
        <p className="mt-0.5 flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: RENK_A }} />
          {sayi(kesA[imlec])}
        </p>
      )}
      {egriB && (
        <p className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: RENK_B }} />
          {sayi(egriB[imlec])}
        </p>
      )}
    </div>
  )

  return (
    <div>
      {!kompakt && (
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          {[
            [a, RENK_A, egriA],
            [b, RENK_B, egriB],
          ].map(([s, renk, e]) => (
            <span key={(s as SinavIstatistik).anahtar} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: renk as string }} />
              {(s as SinavIstatistik).ad}
              {!e && <span className="text-slate-400">(tarih yok, çizilmedi)</span>}
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        {!kompakt && (
          <div className="flex shrink-0 flex-col justify-between pb-6 text-right text-[11px] text-slate-400 tabular-nums" style={{ height: Y + 24 }}>
            {yEtiketleri.map((n, i) => (
              <span key={i}>{sayi(n)}</span>
            ))}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div
            className="relative touch-none"
            style={{ height: Y }}
            onPointerMove={hareket}
            onPointerDown={hareket}
            onPointerLeave={() => setImlec(null)}
          >
            <svg viewBox={`0 0 ${G} ${Y}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
              {[0, 0.5, 1].map((o) => (
                <line key={o} x1={0} x2={G} y1={y(enCok * o)} y2={y(enCok * o)} stroke="#e2e8f0" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              ))}
              {egriB && <path d={alan(egriB)} fill={RENK_B} opacity={0.08} />}
              {kesA && <path d={alan(kesA)} fill={RENK_A} opacity={0.12} />}
              {egriB && (
                <path d={yol(egriB)} fill="none" stroke={RENK_B} strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
              )}
              {kesA && <path d={yol(kesA)} fill="none" stroke={RENK_A} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />}
              {bugunIndeks !== null && (
                <line x1={x(bugunIndeks)} x2={x(bugunIndeks)} y1={0} y2={Y} stroke="#94a3b8" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
              )}
              {imlec !== null && (
                <line x1={x(imlec)} x2={x(imlec)} y1={0} y2={Y} stroke="#0f172a" strokeOpacity={0.3} vectorEffect="non-scaling-stroke" />
              )}
            </svg>
            {bugunIndeks !== null && !kompakt && (
              <span
                className="absolute -top-1 -translate-x-1/2 rounded bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-500"
                style={{ left: `${(bugunIndeks / aralik) * 100}%` }}
              >
                Bugün
              </span>
            )}
            {ipucu}
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
            {xEtiketleri.map((g) => (
              <span key={g}>{g === 0 ? 'Sınav günü' : `${g} gün kala`}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Yan yana çubuklar (sınıf, ilçe, okul)
// ---------------------------------------------------------------------------
function IkiliCubuklar({
  a,
  b,
  sirali = false,
  sinir,
}: {
  a: [string, number][]
  b: [string, number][]
  /** true: A ve B'deki sıra korunur (sınıflar); false: iki sınavın toplamına göre çoktan aza */
  sirali?: boolean
  sinir?: number
}) {
  const [hepsi, setHepsi] = useState(false)
  const satirlar = useMemo(() => {
    const ma = new Map(a)
    const mb = new Map(b)
    const anahtarlar = [...new Set([...a.map(([k]) => k), ...b.map(([k]) => k)])]
    if (sirali) {
      anahtarlar.sort((x, y) => sinifSirasi(x) - sinifSirasi(y) || x.localeCompare(y, 'tr'))
    } else {
      anahtarlar.sort((x, y) => (mb.get(y) ?? 0) + (ma.get(y) ?? 0) - ((mb.get(x) ?? 0) + (ma.get(x) ?? 0)))
    }
    return anahtarlar.map((k) => ({ k, a: ma.get(k) ?? 0, b: mb.get(k) ?? 0 }))
  }, [a, b, sirali])

  if (satirlar.length === 0) return <p className="text-sm text-slate-400">Veri yok</p>

  const gorunen = sinir && !hepsi ? satirlar.slice(0, sinir) : satirlar
  const enCok = Math.max(1, ...satirlar.flatMap((s) => [s.a, s.b]))
  const toplamA = Math.max(1, a.reduce((t, [, n]) => t + n, 0))
  const toplamB = Math.max(1, b.reduce((t, [, n]) => t + n, 0))

  return (
    <div>
      <ul className="space-y-3">
        {gorunen.map((s) => (
          <li key={s.k}>
            <p className="mb-1 truncate text-sm text-slate-700" title={s.k}>
              {s.k}
            </p>
            <div className="space-y-1">
              {(
                [
                  [s.a, toplamA, RENK_A],
                  [s.b, toplamB, RENK_B],
                ] as const
              ).map(([n, toplam, renk], i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="h-2 min-w-0 flex-1 rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${(n / enCok) * 100}%`, background: renk, minWidth: n ? 4 : 0 }}
                    />
                  </div>
                  <span className="w-16 shrink-0 text-right text-xs text-slate-600 tabular-nums">
                    <span className="font-semibold text-slate-900">{sayi(n)}</span>{' '}
                    <span className="text-slate-400">%{Math.round((n / toplam) * 100)}</span>
                  </span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {sinir && satirlar.length > sinir && (
        <button type="button" onClick={() => setHepsi((h) => !h)} className="btn-hayalet mt-3 h-8 px-2 text-xs">
          {hepsi ? 'Daha az göster' : `Tümünü göster (${satirlar.length})`}
        </button>
      )}
    </div>
  )
}

/** "3. Sınıf" -> 3, "Mezun" -> 13, diğerleri en sona */
function sinifSirasi(s: string) {
  const n = parseInt(s, 10)
  if (!Number.isNaN(n)) return n
  return s === 'Mezun' ? 13 : 99
}

// ---------------------------------------------------------------------------
// Tüm sınavlar tablosu
// ---------------------------------------------------------------------------
const DURUM_RENK: Record<SinavDurumu, string> = {
  acik: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  kapali: 'bg-slate-100 text-slate-600 ring-slate-200',
  gecmis: 'bg-amber-50 text-amber-700 ring-amber-200',
  eski: 'bg-violet-50 text-violet-700 ring-violet-200',
}

function TumSinavlar({
  sinavlar,
  a,
  b,
  sec,
}: {
  sinavlar: SinavIstatistik[]
  a?: SinavIstatistik
  b?: SinavIstatistik
  sec: (taraf: 'a' | 'b', anahtar: string) => void
}) {
  const enCok = Math.max(1, ...sinavlar.map((s) => s.toplam))
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-slate-900">Tüm sınavlar</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Şubenin bütün sınavları ve başvuru sayıları. Elle arşive alınan başvurular da toplama dahildir.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs font-semibold text-slate-500">
              <th className="px-4 py-2.5 sm:px-5">Sınav</th>
              <th className="px-3 py-2.5">Durum</th>
              <th className="px-3 py-2.5">Başvuru dönemi</th>
              <th className="px-3 py-2.5">Başvuru</th>
              <th className="px-3 py-2.5">En kalabalık sınıf</th>
              <th className="px-4 py-2.5 text-right sm:px-5">Karşılaştır</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sinavlar.map((s) => {
              const enKalabalik = [...s.siniflar].sort((x, y) => y[1] - x[1])[0]
              const secili = s.anahtar === a?.anahtar ? 'a' : s.anahtar === b?.anahtar ? 'b' : null
              return (
                <tr key={s.anahtar} className={secili ? 'bg-slate-50/80' : ''}>
                  <td className="px-4 py-3 sm:px-5">
                    <div className="flex items-center gap-2">
                      {secili && (
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: secili === 'a' ? RENK_A : RENK_B }}
                          aria-hidden
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{s.ad}</p>
                        <p className="text-xs text-slate-500">{sinavTarihi(s)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1 ${DURUM_RENK[s.durum]}`}>
                      {DURUM_ETIKET[s.durum]}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs whitespace-nowrap text-slate-600">
                    {s.ilkBasvuru ? `${tarihYaz(s.ilkBasvuru)} – ${tarihYaz(s.sonBasvuru)}` : '—'}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className="w-10 font-semibold text-slate-900 tabular-nums">{sayi(s.toplam)}</span>
                      <div className="hidden h-1.5 w-20 rounded-full bg-slate-100 sm:block">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${(s.toplam / enCok) * 100}%` }} />
                      </div>
                    </div>
                    {s.arsivlenen > 0 && <p className="text-[11px] text-slate-400">{sayi(s.arsivlenen)} arşivde</p>}
                  </td>
                  <td className="px-3 py-3 text-slate-700">
                    {enKalabalik ? (
                      <>
                        {enKalabalik[0]} <span className="text-xs text-slate-400">· {sayi(enKalabalik[1])}</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-right sm:px-5">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        onClick={() => sec('a', s.anahtar)}
                        disabled={secili === 'a'}
                        className="btn-hayalet h-8 px-2 text-xs"
                        title="Sol tarafa (sınav) al"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: RENK_A }} /> Sınav
                      </button>
                      <button
                        type="button"
                        onClick={() => sec('b', s.anahtar)}
                        disabled={secili === 'b'}
                        className="btn-hayalet h-8 px-2 text-xs"
                        title="Karşılaştırılan sınav yap"
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: RENK_B }} /> Karşılaştır
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Iskelet() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-24 rounded-2xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[130px] rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
      <div className="h-72 rounded-2xl border border-slate-200 bg-white" />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Panel girişi (Başvurular) için kısa özet
// ---------------------------------------------------------------------------
export function KarsilastirmaOzeti() {
  const { veri, ekle } = useKarsilastirma()
  if (!veri) return null
  const { a, b } = varsayilanCift(veri.sinavlar)
  if (!a || !b || !guncelMi(a)) return null

  const { kalan, ayniNokta, ortak } = ciftOzeti(a, b, veri.bugun)

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Geçmiş sınavla karşılaştırma</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: RENK_A }} />
              {a.ad}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: RENK_B }} />
              {b.ad}
            </span>
            <span>Arşive alınan başvurular dahil</span>
          </p>
        </div>
        <Link href={ekle('/admin/arsiv')} className="btn-ikincil h-9 text-xs">
          Ayrıntılı karşılaştırma
          <Ikon ad="sag" className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
          <OzetDegeri etiket="Toplam başvuru" deger={`${sayi(a.toplam)} / ${sayi(b.toplam)}`}>
            <Degisim yuzde={yuzdeDegisim(a.toplam, b.toplam)} metin="" />
          </OzetDegeri>
          {ayniNokta !== null ? (
            <OzetDegeri etiket={kalan === 0 ? 'Sınav günü itibarıyla' : `Sınava ${kalan} gün kala`} deger={`${sayi(a.toplam)} / ${sayi(ayniNokta)}`}>
              <Degisim yuzde={yuzdeDegisim(a.toplam, ayniNokta)} metin="" />
            </OzetDegeri>
          ) : (
            <OzetDegeri etiket="Sınava kalan" deger={kalan === null ? '—' : kalan >= 0 ? `${kalan} gün` : 'Yapıldı'} />
          )}
          <OzetDegeri etiket="Tekrar başvuran" deger={sayi(ortak)}>
            <span className="text-slate-500">iki sınava da</span>
          </OzetDegeri>
          <OzetDegeri
            etiket="En kalabalık sınıf"
            deger={[...a.siniflar].sort((x, y) => y[1] - x[1])[0]?.[0] ?? '—'}
          >
            <span className="text-slate-500">
              öncekinde {[...b.siniflar].sort((x, y) => y[1] - x[1])[0]?.[0] ?? '—'}
            </span>
          </OzetDegeri>
        </dl>
        <div className="min-w-0">
          <BirikimGrafigi a={a} b={b} bugun={veri.bugun} kompakt />
        </div>
      </div>
    </section>
  )
}

function OzetDegeri({ etiket, deger, children }: { etiket: string; deger: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-slate-100">
      <dt className="truncate text-[11px] font-semibold text-slate-500">{etiket}</dt>
      <dd className="mt-0.5 truncate text-lg font-bold text-slate-900 tabular-nums">{deger}</dd>
      {children && <dd className="mt-0.5 truncate text-[11px]">{children}</dd>}
    </div>
  )
}
