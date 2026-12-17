'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { AdminBasvuru } from '@/lib/admin-basvuru'
import { AdminShell } from '@/components/admin/AdminShell'
import { BasvuruDetay } from '@/components/admin/BasvuruDetay'
import { useAdminSube, useSubeSinavlari } from '@/components/admin/useAdminSube'
import {
  Ikon,
  Yukleniyor,
  basHarfler,
  goreliTarih,
  istanbulGunu,
  sadelestir,
  telefonGoster,
  usePanel,
} from '@/components/admin/ui'

export type ListeTuru = 'ana' | 'arsiv' | 'yedek'

const TUR_BILGI: Record<ListeTuru, { baslik: string; aciklama: string; sorgu: string; bos: string }> = {
  ana: {
    baslik: 'Başvurular',
    aciklama: 'Güncel sınavlara gelen başvurular',
    sorgu: '',
    bos: 'Güncel sınavlar için henüz başvuru yok. Form açıldığında başvurular burada görünecek.',
  },
  arsiv: {
    baslik: 'Arşiv',
    aciklama: 'Ana listeden elle arşive alınan başvurular. Veri silinmez; dilediğiniz zaman geri alabilirsiniz.',
    sorgu: 'arsiv=true',
    bos: 'Arşivde başvuru yok. Ana listeden seçtiğiniz başvuruları arşive alabilirsiniz.',
  },
  yedek: {
    baslik: 'Eski sınavlar',
    aciklama: 'Arşive kaldırılan sınavlara ve eski sisteme ait başvurular (salt okunur)',
    sorgu: 'yedek=true',
    bos: 'Eski sınavlara ait başvuru bulunmuyor.',
  },
}

const SAYFA_BOYUTU = 50
const BELIRTILMEDI = '__yok__'

type Filtreler = { sinav: string; oturum: string; sinif: string; okul: string; baslangic: string; bitis: string }
const BOS_FILTRE: Filtreler = { sinav: '', oturum: '', sinif: '', okul: '', baslangic: '', bitis: '' }
type SiralamaAlani = 'tarih' | 'ad' | 'sinif' | 'okul'

const oturumAdi = (b: Pick<AdminBasvuru, 'oturum'>) => b.oturum?.split(' · ')[0]?.trim() || ''
const turkceSirala = (a: string, b: string) => a.localeCompare(b, 'tr', { numeric: true })

export function BasvuruListesi({
  tur,
  ust,
  ozetSonrasi,
}: {
  tur: ListeTuru
  /** Sayfa içeriğinin en üstünde gösterilir (örn. arşiv sekmeleri) */
  ust?: React.ReactNode
  /** Özet kartlarının hemen altında gösterilir (örn. geçmiş sınav karşılaştırması) */
  ozetSonrasi?: React.ReactNode
}) {
  const { status, sube, ekle } = useAdminSube()
  const { bildir, onayla } = usePanel()
  const bilgi = TUR_BILGI[tur]

  const [basvurular, setBasvurular] = useState<AdminBasvuru[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState('')
  const [sonGuncelleme, setSonGuncelleme] = useState<Date | null>(null)

  const [arama, setArama] = useState('')
  const [filtre, setFiltre] = useState<Filtreler>(BOS_FILTRE)
  const [ekFiltreAcik, setEkFiltreAcik] = useState(false)
  const [siralama, setSiralama] = useState<{ alan: SiralamaAlani; artan: boolean }>({ alan: 'tarih', artan: false })
  const [sayfa, setSayfa] = useState(1)
  const [secili, setSecili] = useState<Set<string>>(new Set())
  const [detayId, setDetayId] = useState<string | null>(null)
  const [islemde, setIslemde] = useState(false)
  const [disaAktariliyor, setDisaAktariliyor] = useState(false)

  const aramaRef = useRef<HTMLInputElement>(null)
  const tumunuSecRef = useRef<HTMLInputElement>(null)

  const sinavlar = useSubeSinavlari(status === 'authenticated', ekle, sube)

  const getir = useCallback(
    async (sessiz = false) => {
      if (!sessiz) setYukleniyor(true)
      setHata('')
      try {
        const q = [bilgi.sorgu, `_t=${Date.now()}`].filter(Boolean).join('&')
        const r = await fetch(ekle(`/api/admin/basvurular?${q}`), { cache: 'no-store' })
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'Başvurular yüklenemedi')
        setBasvurular(await r.json())
        setSonGuncelleme(new Date())
      } catch (e) {
        setHata(e instanceof Error ? e.message : 'Başvurular yüklenemedi')
      } finally {
        setYukleniyor(false)
      }
    },
    // ekle, sube'den türetilir
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bilgi.sorgu, sube]
  )

  // Şube değişince her şeyi sıfırla
  useEffect(() => {
    if (status !== 'authenticated') return
    setSecili(new Set())
    setFiltre(BOS_FILTRE)
    setArama('')
    setDetayId(null)
    getir()
  }, [status, getir])

  // "/" ile aramaya odaklan
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      const hedef = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(hedef.tagName)) {
        e.preventDefault()
        aramaRef.current?.focus()
      }
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [])

  // ---------------------------------------------------------------------------
  // Türetilmiş veriler
  // ---------------------------------------------------------------------------
  const secenekler = useMemo(() => {
    const sinavAdlari = new Set<string>()
    const siniflar = new Set<string>()
    const okullar = new Set<string>()
    let belirtilmeyen = false
    for (const b of basvurular) {
      if (b.sinavSecimi?.trim()) sinavAdlari.add(b.sinavSecimi)
      else belirtilmeyen = true
      if (b.ogrenciSinifi) siniflar.add(b.ogrenciSinifi)
      if (b.okul) okullar.add(b.okul)
    }
    // Panelde tanımlı ama henüz başvurusu olmayan güncel sınavları da göster
    if (tur === 'ana') sinavlar.filter((s) => !s.arsivde).forEach((s) => sinavAdlari.add(s.ad))
    const oturumlar = new Set<string>()
    for (const b of basvurular) {
      if (filtre.sinav && b.sinavSecimi !== filtre.sinav) continue
      const o = oturumAdi(b)
      if (o) oturumlar.add(o)
    }
    return {
      sinavlar: [...sinavAdlari].sort(turkceSirala),
      belirtilmeyen,
      oturumlar: [...oturumlar].sort(turkceSirala),
      siniflar: [...siniflar].sort(turkceSirala),
      okullar: [...okullar].sort(turkceSirala),
    }
  }, [basvurular, sinavlar, tur, filtre.sinav])

  const filtreli = useMemo(() => {
    const q = sadelestir(arama.trim())
    const qRakam = arama.replace(/\D/g, '').replace(/^0/, '')
    const bas = filtre.baslangic
    const bit = filtre.bitis
    return basvurular.filter((b) => {
      if (filtre.sinav === BELIRTILMEDI ? !!b.sinavSecimi?.trim() : filtre.sinav && b.sinavSecimi !== filtre.sinav) return false
      if (filtre.oturum && oturumAdi(b) !== filtre.oturum) return false
      if (filtre.sinif && b.ogrenciSinifi !== filtre.sinif) return false
      if (filtre.okul && b.okul !== filtre.okul) return false
      if (bas || bit) {
        const gun = istanbulGunu(b.createdAt)
        if (bas && gun < bas) return false
        if (bit && gun > bit) return false
      }
      if (!q) return true
      const metin = sadelestir(
        [b.ogrenciAdSoyad, b.okul, b.email, b.anneAdSoyad, b.babaAdSoyad, b.adresMahalle].filter(Boolean).join(' ')
      )
      if (q.split(/\s+/).every((p) => metin.includes(p))) return true
      if (qRakam.length >= 3) {
        return b.ogrenciTc.includes(qRakam) || b.anneCepTel.includes(qRakam) || b.babaCepTel.includes(qRakam)
      }
      return false
    })
  }, [basvurular, arama, filtre])

  const sirali = useMemo(() => {
    const yon = siralama.artan ? 1 : -1
    const l = [...filtreli]
    l.sort((a, b) => {
      switch (siralama.alan) {
        case 'ad':
          return yon * turkceSirala(a.ogrenciAdSoyad, b.ogrenciAdSoyad)
        case 'sinif':
          return yon * turkceSirala(a.ogrenciSinifi, b.ogrenciSinifi)
        case 'okul':
          return yon * turkceSirala(a.okul, b.okul)
        default:
          return yon * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      }
    })
    return l
  }, [filtreli, siralama])

  const sayfaSayisi = Math.max(1, Math.ceil(sirali.length / SAYFA_BOYUTU))
  const gecerliSayfa = Math.min(sayfa, sayfaSayisi)
  const sayfadakiler = sirali.slice((gecerliSayfa - 1) * SAYFA_BOYUTU, gecerliSayfa * SAYFA_BOYUTU)

  // Filtre/arama değişince ilk sayfaya dön ve görünmeyen seçimleri bırak
  useEffect(() => {
    setSayfa(1)
  }, [arama, filtre, siralama])
  useEffect(() => {
    const gorunen = new Set(filtreli.map((b) => b.id))
    setSecili((s) => {
      const yeni = new Set([...s].filter((id) => gorunen.has(id)))
      return yeni.size === s.size ? s : yeni
    })
  }, [filtreli])

  const istatistik = useMemo(() => {
    const bugun = istanbulGunu(new Date())
    const gunler: { gun: string; sayi: number }[] = []
    for (let i = 13; i >= 0; i--) {
      gunler.push({ gun: istanbulGunu(new Date(Date.now() - i * 86400000)), sayi: 0 })
    }
    const gunIndeks = new Map(gunler.map((g, i) => [g.gun, i]))
    let bugunSayi = 0
    for (const b of basvurular) {
      const g = istanbulGunu(b.createdAt)
      if (g === bugun) bugunSayi++
      const i = gunIndeks.get(g)
      if (i !== undefined) gunler[i].sayi++
    }
    const son7 = gunler.slice(7).reduce((t, g) => t + g.sayi, 0)
    const onceki7 = gunler.slice(0, 7).reduce((t, g) => t + g.sayi, 0)
    return { bugunSayi, son7, onceki7, gunler }
  }, [basvurular])

  const sinavOzeti = useMemo(() => {
    const harita = new Map<string, { toplam: number; oturumlar: Map<string, number> }>()
    for (const b of basvurular) {
      const ad = b.sinavSecimi?.trim()
      if (!ad) continue
      const k = harita.get(ad) ?? { toplam: 0, oturumlar: new Map() }
      k.toplam++
      const o = oturumAdi(b)
      if (o) k.oturumlar.set(o, (k.oturumlar.get(o) ?? 0) + 1)
      harita.set(ad, k)
    }
    if (tur === 'ana') {
      for (const s of sinavlar) if (!s.arsivde && !harita.has(s.ad)) harita.set(s.ad, { toplam: 0, oturumlar: new Map() })
    }
    return [...harita.entries()]
      .map(([ad, v]) => ({
        ad,
        toplam: v.toplam,
        aktif: sinavlar.find((s) => s.ad === ad)?.aktif,
        oturumlar: [...v.oturumlar.entries()].sort((a, b) => turkceSirala(a[0], b[0])),
      }))
      .sort((a, b) => b.toplam - a.toplam || turkceSirala(a.ad, b.ad))
  }, [basvurular, sinavlar, tur])

  const filtreSayisi = Object.values(filtre).filter(Boolean).length + (arama.trim() ? 1 : 0)
  const sinavKolonu = basvurular.some((b) => !!b.sinavSecimi)
  const detayIndeks = detayId ? sirali.findIndex((b) => b.id === detayId) : -1
  const detay = detayIndeks >= 0 ? sirali[detayIndeks] : basvurular.find((b) => b.id === detayId) ?? null

  // Tümünü seç kutusu
  const gorunenIdler = filtreli.map((b) => b.id)
  const tumuSecili = gorunenIdler.length > 0 && gorunenIdler.every((id) => secili.has(id))
  const sayfaSecili = sayfadakiler.length > 0 && sayfadakiler.every((b) => secili.has(b.id))
  useEffect(() => {
    if (tumunuSecRef.current) tumunuSecRef.current.indeterminate = secili.size > 0 && !sayfaSecili
  }, [secili, sayfaSecili])

  // ---------------------------------------------------------------------------
  // İşlemler
  // ---------------------------------------------------------------------------
  const filtreAyarla = (k: keyof Filtreler, v: string) =>
    setFiltre((f) => ({ ...f, [k]: v, ...(k === 'sinav' ? { oturum: '' } : {}) }))

  const temizle = () => {
    setFiltre(BOS_FILTRE)
    setArama('')
  }

  const siralamaDegistir = (alan: SiralamaAlani) =>
    setSiralama((s) => (s.alan === alan ? { alan, artan: !s.artan } : { alan, artan: alan !== 'tarih' }))

  const satirSec = (id: string) =>
    setSecili((s) => {
      const y = new Set(s)
      if (y.has(id)) y.delete(id)
      else y.add(id)
      return y
    })

  const sayfayiSec = () =>
    setSecili((s) => {
      const y = new Set(s)
      if (sayfaSecili) sayfadakiler.forEach((b) => y.delete(b.id))
      else sayfadakiler.forEach((b) => y.add(b.id))
      return y
    })

  const arsivIslemi = async (ids: string[], geriAl: boolean, sorma = false): Promise<boolean> => {
    if (ids.length === 0) return false
    if (!sorma) {
      const ok = await onayla(
        geriAl
          ? {
              baslik: `${ids.length} başvuru ana listeye geri alınsın mı?`,
              mesaj: 'Seçilen başvurular arşivden çıkarılıp Başvurular sayfasında yeniden görünecek.',
              onayEtiketi: 'Geri al',
            }
          : {
              baslik: `${ids.length} başvuru arşive alınsın mı?`,
              mesaj: 'Başvurular ana listeden kalkar ve Arşiv sayfasına taşınır. Veri silinmez, istediğiniz zaman geri alabilirsiniz.',
              onayEtiketi: 'Arşive al',
              tehlikeli: true,
            }
      )
      if (!ok) return false
    }
    setIslemde(true)
    try {
      const r = await fetch(ekle('/api/admin/basvurular/arsivle'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, geriAl }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'İşlem başarısız')
      const n: number = d.arsivlenen ?? 0
      // Listeden çıkar (bu sayfa ya ana ya arşiv listesi)
      const idSet = new Set(ids)
      setBasvurular((l) => l.filter((b) => !idSet.has(b.id)))
      setSecili(new Set())
      if (detayId && idSet.has(detayId)) setDetayId(null)
      bildir(
        geriAl ? `${n} başvuru ana listeye geri alındı` : `${n} başvuru arşive alındı`,
        'basari',
        sorma
          ? undefined
          : {
              etiket: 'Geri al',
              fn: async () => {
                if (await arsivIslemi(ids, !geriAl, true)) getir(true)
              },
            }
      )
      return true
    } catch (e) {
      bildir(e instanceof Error ? e.message : 'İşlem başarısız', 'hata')
      return false
    } finally {
      setIslemde(false)
    }
  }

  const disaAktar = async (ids: string[], etiket: string) => {
    if (ids.length === 0) return
    setDisaAktariliyor(true)
    try {
      const r = await fetch(ekle(`/api/admin/export${bilgi.sorgu ? `?${bilgi.sorgu}` : ''}`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'Excel dosyası oluşturulamadı')
      const blob = await r.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${sube.toLocaleLowerCase('tr-TR')}-${tur === 'ana' ? 'basvurular' : tur}-${etiket}-${istanbulGunu(new Date())}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      bildir(`${ids.length} başvuru Excel'e aktarıldı`)
    } catch (e) {
      bildir(e instanceof Error ? e.message : 'Excel dosyası oluşturulamadı', 'hata')
    } finally {
      setDisaAktariliyor(false)
    }
  }

  // ---------------------------------------------------------------------------
  // Görünüm
  // ---------------------------------------------------------------------------
  const eylemler = (
    <>
      <button
        type="button"
        onClick={() => getir(true)}
        className="btn-hayalet"
        title={sonGuncelleme ? `Son güncelleme: ${sonGuncelleme.toLocaleTimeString('tr-TR')}` : undefined}
      >
        <Ikon ad="yenile" className="h-4 w-4" />
        Yenile
      </button>
      <button
        type="button"
        onClick={() => disaAktar(filtreli.map((b) => b.id), filtreSayisi ? 'filtrelenmis' : 'tumu')}
        disabled={disaAktariliyor || filtreli.length === 0}
        className="btn-birincil"
      >
        {disaAktariliyor ? <Yukleniyor className="h-4 w-4" /> : <Ikon ad="indir" className="h-4 w-4" />}
        Excel{filtreSayisi > 0 && filtreli.length > 0 ? ` (${filtreli.length})` : ''}
      </button>
    </>
  )

  return (
    <AdminShell
      baslik={bilgi.baslik}
      aciklama={
        <>
          <span className="font-medium text-slate-700">{sube} şubesi</span> · {bilgi.aciklama}
        </>
      }
      eylemler={eylemler}
    >
      {ust}
      {hata ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <Ikon ad="uyari" className="mx-auto h-10 w-10 text-rose-500" />
          <p className="mt-3 font-semibold text-rose-900">{hata}</p>
          <button type="button" onClick={() => getir()} className="btn-ikincil mt-4">
            Tekrar dene
          </button>
        </div>
      ) : yukleniyor ? (
        <Iskelet />
      ) : (
        <>
          {/* ------------------------- Özet kartları ------------------------- */}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
            <OzetKarti etiket="Toplam" deger={basvurular.length} ikon="liste" />
            {tur === 'yedek' ? (
              <>
                <OzetKarti etiket="Sınav" deger={secenekler.sinavlar.length} ikon="takvim" />
                <OzetKarti etiket="Okul" deger={secenekler.okullar.length} ikon="ogrenci" />
              </>
            ) : (
              <>
                <OzetKarti etiket="Bugün" deger={istatistik.bugunSayi} ikon="takvim" vurgu={istatistik.bugunSayi > 0} />
                <OzetKarti
                  etiket="Son 7 gün"
                  deger={istatistik.son7}
                  ikon="grafik"
                  alt={<Egilim simdi={istatistik.son7} once={istatistik.onceki7} />}
                  grafik={istatistik.gunler.map((g) => g.sayi)}
                />
              </>
            )}
            <OzetKarti
              etiket="Görüntülenen"
              deger={filtreli.length}
              ikon="filtre"
              alt={filtreSayisi > 0 ? <span className="text-brand-700">{filtreSayisi} filtre etkin</span> : 'Filtre yok'}
            />
          </div>

          {ozetSonrasi}

          {/* ------------------------- Sınav kartları ------------------------- */}
          {sinavOzeti.length > 0 && (
            <section className="mt-6">
              <div className="mb-2.5 flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Sınavlara göre</h2>
                <p className="hidden text-xs text-slate-500 sm:block">Filtrelemek için bir sınava veya oturuma tıklayın</p>
              </div>
              <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-3">
                {sinavOzeti.map((s) => {
                  const secim = filtre.sinav === s.ad
                  const oran = basvurular.length ? Math.round((s.toplam / basvurular.length) * 100) : 0
                  return (
                    <div
                      key={s.ad}
                      className={`min-w-[260px] snap-start rounded-2xl border bg-white p-4 shadow-sm transition ${
                        secim ? 'border-brand-500 ring-4 ring-brand-500/10' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => filtreAyarla('sinav', secim ? '' : s.ad)}
                        className="block w-full text-left"
                        aria-pressed={secim}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="line-clamp-2 text-sm font-semibold text-slate-800">{s.ad}</p>
                          {s.aktif !== undefined && tur === 'ana' && (
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                s.aktif ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {s.aktif ? 'Başvuruya açık' : 'Kapalı'}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-end justify-between">
                          <p className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{s.toplam}</p>
                          <p className="text-xs text-slate-500">%{oran}</p>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-brand-500" style={{ width: `${oran}%` }} />
                        </div>
                      </button>
                      {s.oturumlar.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {s.oturumlar.map(([o, n]) => {
                            const osec = secim && filtre.oturum === o
                            return (
                              <button
                                key={o}
                                type="button"
                                onClick={() =>
                                  setFiltre((f) => ({ ...f, sinav: s.ad, oturum: osec ? '' : o }))
                                }
                                className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                                  osec ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                              >
                                {o} <span className={osec ? 'text-brand-100' : 'text-slate-400'}>· {n}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* ------------------------- Arama ve filtreler ------------------------- */}
          <section className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 p-3 sm:p-4 xl:flex-row xl:items-center">
              <div className="relative flex-1">
                <Ikon ad="ara" className="pointer-events-none absolute top-1/2 left-3 h-[18px] w-[18px] -translate-y-1/2 text-slate-400" />
                <input
                  ref={aramaRef}
                  type="search"
                  value={arama}
                  onChange={(e) => setArama(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && setArama('')}
                  placeholder="Öğrenci, veli, okul, TC veya telefon ara…"
                  className="panel-girdi h-11 pr-10 pl-10"
                  aria-label="Başvurularda ara"
                />
                {!arama && (
                  <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-medium text-slate-400 sm:block">
                    /
                  </kbd>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {sinavKolonu || secenekler.sinavlar.length > 0 ? (
                  <select
                    value={filtre.sinav}
                    onChange={(e) => filtreAyarla('sinav', e.target.value)}
                    className="panel-girdi h-11 sm:w-52"
                    aria-label="Sınav"
                  >
                    <option value="">Tüm sınavlar</option>
                    {secenekler.sinavlar.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    {secenekler.belirtilmeyen && <option value={BELIRTILMEDI}>Sınav belirtilmemiş</option>}
                  </select>
                ) : null}
                <select
                  value={filtre.sinif}
                  onChange={(e) => filtreAyarla('sinif', e.target.value)}
                  className="panel-girdi h-11 sm:w-40"
                  aria-label="Sınıf"
                >
                  <option value="">Tüm sınıflar</option>
                  {secenekler.siniflar.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setEkFiltreAcik((v) => !v)}
                  className={`btn-ikincil col-span-2 h-11 sm:col-span-1 ${ekFiltreAcik ? 'border-brand-400 text-brand-700' : ''}`}
                  aria-expanded={ekFiltreAcik}
                >
                  <Ikon ad="filtre" className="h-4 w-4" />
                  Diğer filtreler
                  {(filtre.oturum || filtre.okul || filtre.baslangic || filtre.bitis) && (
                    <span className="h-2 w-2 rounded-full bg-brand-500" />
                  )}
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {ekFiltreAcik && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="grid gap-3 border-t border-slate-100 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-4">
                    <Etiketli etiket="Oturum">
                      <select
                        value={filtre.oturum}
                        onChange={(e) => filtreAyarla('oturum', e.target.value)}
                        className="panel-girdi"
                        disabled={secenekler.oturumlar.length === 0}
                      >
                        <option value="">{secenekler.oturumlar.length ? 'Tüm oturumlar' : 'Oturum yok'}</option>
                        {secenekler.oturumlar.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </Etiketli>
                    <Etiketli etiket="Okul">
                      <select value={filtre.okul} onChange={(e) => filtreAyarla('okul', e.target.value)} className="panel-girdi">
                        <option value="">Tüm okullar ({secenekler.okullar.length})</option>
                        {secenekler.okullar.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </Etiketli>
                    <Etiketli etiket="Başvuru tarihi (başlangıç)">
                      <input
                        type="date"
                        value={filtre.baslangic}
                        max={filtre.bitis || undefined}
                        onChange={(e) => filtreAyarla('baslangic', e.target.value)}
                        className="panel-girdi"
                      />
                    </Etiketli>
                    <Etiketli etiket="Başvuru tarihi (bitiş)">
                      <input
                        type="date"
                        value={filtre.bitis}
                        min={filtre.baslangic || undefined}
                        onChange={(e) => filtreAyarla('bitis', e.target.value)}
                        className="panel-girdi"
                      />
                    </Etiketli>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {filtreSayisi > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-3 py-2.5 sm:px-4">
                <span className="text-xs font-medium text-slate-500">
                  {filtreli.length} / {basvurular.length} başvuru:
                </span>
                {arama.trim() && <Cip etiket={`“${arama.trim()}”`} kaldir={() => setArama('')} />}
                {filtre.sinav && (
                  <Cip etiket={filtre.sinav === BELIRTILMEDI ? 'Sınav belirtilmemiş' : filtre.sinav} kaldir={() => filtreAyarla('sinav', '')} />
                )}
                {filtre.oturum && <Cip etiket={filtre.oturum} kaldir={() => filtreAyarla('oturum', '')} />}
                {filtre.sinif && <Cip etiket={filtre.sinif} kaldir={() => filtreAyarla('sinif', '')} />}
                {filtre.okul && <Cip etiket={filtre.okul} kaldir={() => filtreAyarla('okul', '')} />}
                {filtre.baslangic && (
                  <Cip etiket={`${new Date(filtre.baslangic).toLocaleDateString('tr-TR')} ve sonrası`} kaldir={() => filtreAyarla('baslangic', '')} />
                )}
                {filtre.bitis && (
                  <Cip etiket={`${new Date(filtre.bitis).toLocaleDateString('tr-TR')} ve öncesi`} kaldir={() => filtreAyarla('bitis', '')} />
                )}
                <button type="button" onClick={temizle} className="ml-auto text-xs font-semibold text-brand-700 hover:text-brand-900">
                  Tümünü temizle
                </button>
              </div>
            )}
          </section>

          {/* ------------------------- Liste ------------------------- */}
          <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {filtreli.length === 0 ? (
              <BosDurum
                filtreli={basvurular.length > 0}
                mesaj={basvurular.length > 0 ? 'Aramanıza veya filtrelere uyan başvuru bulunamadı.' : bilgi.bos}
                temizle={temizle}
              />
            ) : (
              <>
                {/* Tümünü seç bilgisi */}
                {tur !== 'yedek' && sayfaSecili && !tumuSecili && filtreli.length > sayfadakiler.length && (
                  <div className="border-b border-brand-100 bg-brand-50 px-4 py-2 text-center text-sm text-brand-900">
                    Bu sayfadaki {sayfadakiler.length} başvuru seçildi.{' '}
                    <button type="button" onClick={() => setSecili(new Set(gorunenIdler))} className="font-semibold underline">
                      Görüntülenen {filtreli.length} başvurunun tümünü seç
                    </button>
                  </div>
                )}

                {/* Masaüstü tablo */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="min-w-full text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-semibold text-slate-500">
                      <tr>
                        {tur !== 'yedek' && (
                          <th className="w-12 py-3 pr-2 pl-4">
                            <input
                              ref={tumunuSecRef}
                              type="checkbox"
                              checked={sayfaSecili}
                              onChange={sayfayiSec}
                              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                              aria-label="Bu sayfadakilerin tümünü seç"
                            />
                          </th>
                        )}
                        <SiraBasligi alan="ad" siralama={siralama} degistir={siralamaDegistir} className={tur === 'yedek' ? 'pl-4' : ''}>
                          Öğrenci
                        </SiraBasligi>
                        <SiraBasligi alan="sinif" siralama={siralama} degistir={siralamaDegistir}>
                          Sınıf / Okul
                        </SiraBasligi>
                        {sinavKolonu && <th className="px-3 py-3">Sınav</th>}
                        <th className="px-3 py-3">Veli iletişim</th>
                        <SiraBasligi alan="tarih" siralama={siralama} degistir={siralamaDegistir} className="pr-4">
                          Başvuru
                        </SiraBasligi>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sayfadakiler.map((b) => {
                        const sec = secili.has(b.id)
                        return (
                          <tr
                            key={b.id}
                            onClick={() => setDetayId(b.id)}
                            className={`group cursor-pointer transition ${sec ? 'bg-brand-50/60' : 'hover:bg-slate-50'} ${
                              detayId === b.id ? 'bg-brand-50' : ''
                            }`}
                          >
                            {tur !== 'yedek' && (
                              <td className="py-3 pr-2 pl-4" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={sec}
                                  onChange={() => satirSec(b.id)}
                                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                                  aria-label={`${b.ogrenciAdSoyad} seç`}
                                />
                              </td>
                            )}
                            <td className={`px-3 py-3 ${tur === 'yedek' ? 'pl-4' : ''}`}>
                              <div className="flex items-center gap-3">
                                <Avatar ad={b.ogrenciAdSoyad} />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900 group-hover:text-brand-700">{b.ogrenciAdSoyad}</p>
                                  <p className="font-mono text-xs text-slate-500">{b.ogrenciTc}</p>
                                </div>
                              </div>
                            </td>
                            <td className="max-w-[260px] px-3 py-3">
                              <p className="font-medium text-slate-800">{b.ogrenciSinifi}</p>
                              <p className="truncate text-xs text-slate-500" title={b.okul}>
                                {b.okul}
                              </p>
                            </td>
                            {sinavKolonu && (
                              <td className="max-w-[240px] px-3 py-3">
                                {b.sinavSecimi ? (
                                  <>
                                    <p className="truncate text-slate-800" title={b.sinavSecimi}>
                                      {b.sinavSecimi}
                                    </p>
                                    {b.oturum && (
                                      <p className="truncate text-xs text-slate-500" title={b.oturum}>
                                        {oturumKisa(b.oturum)}
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            )}
                            <td className="px-3 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              <TelSatiri kim="Anne" tel={b.anneCepTel} />
                              <TelSatiri kim="Baba" tel={b.babaCepTel} />
                            </td>
                            <td className="px-3 py-3 pr-4 whitespace-nowrap">
                              <p className="text-slate-700" title={new Date(b.createdAt).toLocaleString('tr-TR')}>
                                {goreliTarih(b.createdAt)}
                              </p>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobil kartlar */}
                <ul className="divide-y divide-slate-100 md:hidden">
                  {sayfadakiler.map((b) => {
                    const sec = secili.has(b.id)
                    return (
                      <li key={b.id} className={`flex gap-3 px-4 py-3.5 ${sec ? 'bg-brand-50/60' : ''}`}>
                        {tur !== 'yedek' && (
                          <input
                            type="checkbox"
                            checked={sec}
                            onChange={() => satirSec(b.id)}
                            className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                            aria-label={`${b.ogrenciAdSoyad} seç`}
                          />
                        )}
                        <button type="button" onClick={() => setDetayId(b.id)} className="min-w-0 flex-1 text-left">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate font-semibold text-slate-900">{b.ogrenciAdSoyad}</p>
                            <p className="shrink-0 text-xs text-slate-500">{goreliTarih(b.createdAt)}</p>
                          </div>
                          <p className="truncate text-sm text-slate-600">
                            {b.ogrenciSinifi} · {b.okul}
                          </p>
                          {b.sinavSecimi && (
                            <p className="mt-1 truncate text-xs text-brand-700">
                              {b.sinavSecimi}
                              {b.oturum ? ` · ${oturumKisa(b.oturum)}` : ''}
                            </p>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>

                {/* Sayfalama */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-sm">
                  <p className="text-slate-600">
                    <span className="font-semibold text-slate-900">
                      {(gecerliSayfa - 1) * SAYFA_BOYUTU + 1}–{Math.min(gecerliSayfa * SAYFA_BOYUTU, sirali.length)}
                    </span>{' '}
                    / {sirali.length} başvuru
                  </p>
                  {sayfaSayisi > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSayfa(gecerliSayfa - 1)}
                        disabled={gecerliSayfa === 1}
                        className="btn-hayalet"
                        aria-label="Önceki sayfa"
                      >
                        <Ikon ad="sol" className="h-4 w-4" />
                      </button>
                      <span className="px-2 text-slate-600 tabular-nums">
                        {gecerliSayfa} / {sayfaSayisi}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSayfa(gecerliSayfa + 1)}
                        disabled={gecerliSayfa === sayfaSayisi}
                        className="btn-hayalet"
                        aria-label="Sonraki sayfa"
                      >
                        <Ikon ad="sag" className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Seçim çubuğuna yer aç */}
          {secili.size > 0 && <div className="h-20" />}
        </>
      )}

      {/* ------------------------- Toplu işlem çubuğu ------------------------- */}
      <AnimatePresence>
        {secili.size > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed inset-x-0 bottom-0 z-40 p-3 sm:bottom-4 lg:pl-72"
          >
            <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-2xl">
              <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-500 px-2 text-sm font-bold tabular-nums">
                {secili.size}
              </span>
              <span className="text-sm font-medium">seçili</span>
              <button
                type="button"
                onClick={() => setSecili(new Set())}
                className="rounded-lg px-2 py-1 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
              >
                Seçimi kaldır
              </button>
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => disaAktar([...secili], 'secilenler')}
                  disabled={disaAktariliyor}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-sm font-semibold hover:bg-white/20 disabled:opacity-50"
                >
                  <Ikon ad="indir" className="h-4 w-4" />
                  <span className="hidden sm:inline">Excel</span>
                </button>
                {tur !== 'yedek' && (
                  <button
                    type="button"
                    onClick={() => arsivIslemi([...secili], tur === 'arsiv')}
                    disabled={islemde}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-slate-900 hover:bg-brand-50 disabled:opacity-50"
                  >
                    {islemde ? <Yukleniyor className="h-4 w-4" /> : <Ikon ad={tur === 'arsiv' ? 'geriAl' : 'arsiv'} className="h-4 w-4" />}
                    {tur === 'arsiv' ? 'Ana listeye geri al' : 'Arşive al'}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ------------------------- Detay paneli ------------------------- */}
      <AnimatePresence>
        {detay && (
          <BasvuruDetay
            key="detay"
            basvuru={detay}
            konum={detayIndeks >= 0 ? { sira: detayIndeks + 1, toplam: sirali.length } : undefined}
            onceki={detayIndeks > 0 ? () => setDetayId(sirali[detayIndeks - 1].id) : undefined}
            sonraki={detayIndeks >= 0 && detayIndeks < sirali.length - 1 ? () => setDetayId(sirali[detayIndeks + 1].id) : undefined}
            onKapat={() => setDetayId(null)}
            onGuncelle={(g) => setBasvurular((l) => l.map((b) => (b.id === g.id ? { ...b, ...g } : b)))}
            ekle={ekle}
            arsivEylemi={
              tur === 'yedek'
                ? undefined
                : {
                    etiket: tur === 'arsiv' ? 'Ana listeye geri al' : 'Arşive al',
                    ikon: tur === 'arsiv' ? 'geriAl' : 'arsiv',
                    fn: () => arsivIslemi([detay.id], tur === 'arsiv'),
                  }
            }
          />
        )}
      </AnimatePresence>
    </AdminShell>
  )
}

// ---------------------------------------------------------------------------
// Alt bileşenler
// ---------------------------------------------------------------------------

/** "1. Oturum · 8 Ocak 2027 Cuma · 10:00" → "1. Oturum · 8 Ocak · 10:00" */
function oturumKisa(o: string) {
  const p = o.split(' · ')
  if (p.length < 3) return o
  const gun = p[1].split(' ').slice(0, 2).join(' ')
  return `${p[0]} · ${gun} · ${p[p.length - 1]}`
}

function Avatar({ ad }: { ad: string }) {
  // Ada göre sabit, yumuşak bir renk
  const renkler = ['bg-brand-100 text-brand-800', 'bg-sky-100 text-sky-800', 'bg-violet-100 text-violet-800', 'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-800', 'bg-emerald-100 text-emerald-800']
  let h = 0
  for (const c of ad) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${renkler[h % renkler.length]}`}>
      {basHarfler(ad)}
    </span>
  )
}

function TelSatiri({ kim, tel }: { kim: string; tel: string }) {
  if (!tel) return null
  return (
    <a
      href={`tel:0${tel.replace(/^0/, '')}`}
      className="flex items-center gap-1.5 rounded text-slate-700 hover:text-brand-700"
      title={kim === 'Anne' ? 'Anneyi ara' : 'Babayı ara'}
    >
      <span className="w-9 text-xs text-slate-400">{kim}</span>
      <span className="font-mono text-[13px] tabular-nums">{telefonGoster(tel)}</span>
    </a>
  )
}

function SiraBasligi({
  alan,
  siralama,
  degistir,
  children,
  className = '',
}: {
  alan: SiralamaAlani
  siralama: { alan: SiralamaAlani; artan: boolean }
  degistir: (a: SiralamaAlani) => void
  children: React.ReactNode
  className?: string
}) {
  const aktif = siralama.alan === alan
  return (
    <th className={`px-3 py-3 ${className}`} aria-sort={aktif ? (siralama.artan ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        onClick={() => degistir(alan)}
        className={`inline-flex items-center gap-1 rounded transition hover:text-slate-900 ${aktif ? 'text-slate-900' : ''}`}
      >
        {children}
        <Ikon
          ad="asagi"
          className={`h-3.5 w-3.5 transition ${aktif ? 'opacity-100' : 'opacity-0 group-hover:opacity-40'} ${
            aktif && siralama.artan ? 'rotate-180' : ''
          }`}
        />
      </button>
    </th>
  )
}

function OzetKarti({
  etiket,
  deger,
  ikon,
  alt,
  vurgu,
  grafik,
}: {
  etiket: string
  deger: number
  ikon: Parameters<typeof Ikon>[0]['ad']
  alt?: React.ReactNode
  vurgu?: boolean
  grafik?: number[]
}) {
  const enYuksek = grafik ? Math.max(1, ...grafik) : 1
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-xs font-semibold text-slate-500 sm:text-sm">{etiket}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${vurgu ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-600'}`}>
          <Ikon ad={ikon} className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">{deger.toLocaleString('tr-TR')}</p>
      {alt && <div className="mt-1 text-xs text-slate-500">{alt}</div>}
      {grafik && (
        <div className="mt-3 flex h-8 items-end gap-[3px]" aria-hidden>
          {grafik.map((n, i) => (
            <div
              key={i}
              className={`flex-1 rounded-sm ${i >= grafik.length - 7 ? 'bg-brand-400' : 'bg-slate-200'}`}
              style={{ height: `${Math.max(8, (n / enYuksek) * 100)}%` }}
              title={`${n} başvuru`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function Egilim({ simdi, once }: { simdi: number; once: number }) {
  if (once === 0 && simdi === 0) return <span>Son 14 günde başvuru yok</span>
  if (once === 0) return <span className="font-medium text-emerald-600">Önceki haftada başvuru yoktu</span>
  const fark = Math.round(((simdi - once) / once) * 100)
  return (
    <span className={fark >= 0 ? 'font-medium text-emerald-600' : 'font-medium text-rose-600'}>
      {fark >= 0 ? '▲' : '▼'} %{Math.abs(fark)} <span className="font-normal text-slate-500">önceki 7 güne göre</span>
    </span>
  )
}

function Etiketli({ etiket, children }: { etiket: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-600">{etiket}</span>
      {children}
    </label>
  )
}

function Cip({ etiket, kaldir }: { etiket: string; kaldir: () => void }) {
  return (
    <span className="inline-flex max-w-[16rem] items-center gap-1 rounded-full bg-brand-50 py-1 pr-1 pl-2.5 text-xs font-medium text-brand-800 ring-1 ring-brand-200">
      <span className="truncate">{etiket}</span>
      <button type="button" onClick={kaldir} className="rounded-full p-0.5 hover:bg-brand-200/60" aria-label={`${etiket} filtresini kaldır`}>
        <Ikon ad="kapat" className="h-3 w-3" />
      </button>
    </span>
  )
}

function BosDurum({ filtreli, mesaj, temizle }: { filtreli: boolean; mesaj: string; temizle: () => void }) {
  return (
    <div className="px-6 py-16 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Ikon ad={filtreli ? 'ara' : 'liste'} className="h-7 w-7" />
      </span>
      <p className="mx-auto mt-4 max-w-sm text-sm text-slate-600">{mesaj}</p>
      {filtreli && (
        <button type="button" onClick={temizle} className="btn-ikincil mt-4">
          Filtreleri temizle
        </button>
      )}
    </div>
  )
}

function Iskelet() {
  return (
    <div className="animate-pulse">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[120px] rounded-2xl border border-slate-200 bg-white p-5">
            <div className="h-3 w-20 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-14 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="mt-6 h-16 rounded-2xl border border-slate-200 bg-white" />
      <div className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-4">
            <div className="h-9 w-9 rounded-full bg-slate-200" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-40 rounded bg-slate-200" />
              <div className="h-2.5 w-24 rounded bg-slate-100" />
            </div>
            <div className="hidden h-3 w-32 rounded bg-slate-100 sm:block" />
          </div>
        ))}
      </div>
    </div>
  )
}
