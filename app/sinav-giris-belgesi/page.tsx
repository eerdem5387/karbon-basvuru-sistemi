'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { tcKimlikValidator } from '@/lib/validations'

interface SinavGirisBelgesi {
  id: string
  ogrenciAdSoyad: string
  ogrenciTc: string
  okul: string
  ogrenciSinifi: string
  kurumSube: string
  sinavSecimi: string | null
  sinavSaati: string
  siraNumarasi: string
  oturum: string | null
  sinavSalonu: string | null
  sinavAdresi: string | null
  sinavTarihi: string | null
  digerNotlar: string | null
}

type Hata = { tur: 'bulunamadi' | 'hazirlanmadi' | 'genel'; mesaj: string }

export default function SinavGirisBelgesiPage() {
  const [belge, setBelge] = useState<SinavGirisBelgesi | null>(null)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [belge])

  return (
    <div className="min-h-screen bg-[#f4f7f8] text-slate-900 print:bg-white">
      <AnimatePresence mode="wait" initial={false}>
        {belge ? (
          <motion.div
            key="belge"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <BelgeEkrani belge={belge} onYeni={() => setBelge(null)} />
          </motion.div>
        ) : (
          <motion.div key="sorgu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <SorguEkrani onBulundu={setBelge} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sorgulama ekranı
// ---------------------------------------------------------------------------

function SorguEkrani({ onBulundu }: { onBulundu: (b: SinavGirisBelgesi) => void }) {
  const [tc, setTc] = useState('')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<Hata | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const tam = tc.length === 11
  const gecerli = tam && tcKimlikValidator(tc)
  const algoritmaHatasi = tam && !gecerli

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const sorgula = async (e: FormEvent) => {
    e.preventDefault()
    if (!gecerli || yukleniyor) return

    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch('/api/sinav-giris-belgesi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ogrenciTc: tc }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setHata({
          tur: data.kod === 'HAZIRLANMADI' ? 'hazirlanmadi' : data.kod === 'BULUNAMADI' ? 'bulunamadi' : 'genel',
          mesaj: data.error || 'Bir hata oluştu. Lütfen tekrar deneyiniz.',
        })
        return
      }
      onBulundu(data.basvuru)
    } catch {
      setHata({ tur: 'genel', mesaj: 'Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip tekrar deneyiniz.' })
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <>
      <Hero>
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-100 ring-1 ring-white/15">
          <BiletIkon className="h-3.5 w-3.5" />
          Bursluluk sınavı
        </p>
        <h1 className="mt-4 text-[32px] font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl">
          Sınav giriş belgeni{' '}
          <span className="bg-gradient-to-r from-brand-200 to-brand-400 bg-clip-text text-transparent">görüntüle</span>
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-brand-100/85 sm:text-lg">
          Öğrencinin TC Kimlik No&apos;sunu gir; sınav tarihi, saati, salonu ve sıra numarasını gör, belgeyi yazdır.
        </p>
      </Hero>

      <main className="relative mx-auto -mt-24 max-w-xl px-4 pb-16 sm:-mt-28 sm:px-6">
        <form
          onSubmit={sorgula}
          noValidate
          className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8"
        >
          <label htmlFor="tc" className="block text-sm font-semibold text-slate-800">
            Öğrencinin TC Kimlik No&apos;su
          </label>
          <div className="relative mt-2">
            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-slate-400">
              <KimlikIkon className="h-5 w-5" />
            </span>
            <input
              ref={inputRef}
              id="tc"
              name="tc"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={11}
              value={tc}
              onChange={(e) => {
                setTc(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 11))
                setHata(null)
              }}
              placeholder="11 haneli TC Kimlik No"
              aria-invalid={algoritmaHatasi || undefined}
              aria-describedby="tc-ipucu"
              className={`field-control h-14 pl-12 pr-16 text-lg font-semibold tracking-[0.18em] tabular-nums placeholder:font-normal placeholder:tracking-normal sm:text-lg ${
                algoritmaHatasi ? 'field-invalid' : ''
              }`}
            />
            <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center">
              {gecerli ? (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <TikIkon className="h-4 w-4" />
                </span>
              ) : (
                <span className={`text-xs font-semibold tabular-nums ${algoritmaHatasi ? 'text-rose-500' : 'text-slate-400'}`}>
                  {tc.length}/11
                </span>
              )}
            </span>
          </div>
          <p id="tc-ipucu" className={`mt-2 text-xs ${algoritmaHatasi ? 'font-medium text-rose-600' : 'text-slate-500'}`}>
            {algoritmaHatasi
              ? 'Bu TC Kimlik No geçerli görünmüyor, lütfen rakamları kontrol ediniz.'
              : 'Başvuru formunda yazdığınız öğrenci TC Kimlik No’sunu giriniz.'}
          </p>

          <AnimatePresence>{hata && <HataKutusu hata={hata} />}</AnimatePresence>

          <button
            type="submit"
            disabled={!gecerli || yukleniyor}
            className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 text-[15px] font-semibold text-white shadow-lg shadow-brand-900/15 transition outline-none hover:bg-brand-700 focus-visible:ring-4 focus-visible:ring-brand-500/30 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {yukleniyor ? (
              <>
                <Spinner /> Sorgulanıyor…
              </>
            ) : (
              <>
                Belgeyi göster <OkIkon className="h-5 w-5" />
              </>
            )}
          </button>
        </form>

        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          <BilgiMaddesi ikon={<TakvimIkon className="h-5 w-5" />} baslik="Ne zaman hazır?">
            Belge, sınav bilgileri şube tarafından girildiğinde görünür.
          </BilgiMaddesi>
          <BilgiMaddesi ikon={<YaziciIkon className="h-5 w-5" />} baslik="Yazdır ya da kaydet">
            Belgeyi yazdırabilir veya PDF olarak kaydedebilirsiniz.
          </BilgiMaddesi>
          <BilgiMaddesi ikon={<KilitIkon className="h-5 w-5" />} baslik="Gizlilik">
            Sorgu yalnızca TC ile yapılır, bilgiler saklanmaz.
          </BilgiMaddesi>
        </ul>

        <p className="mt-10 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} Karbon Kurs Plus ·{' '}
          <Link href="/kvkk" className="hover:text-slate-800">
            KVKK Aydınlatma Metni
          </Link>
        </p>
      </main>
    </>
  )
}

function HataKutusu({ hata }: { hata: Hata }) {
  const bilgi = hata.tur === 'hazirlanmadi'
  return (
    <motion.div
      initial={{ opacity: 0, height: 0, marginTop: 0 }}
      animate={{ opacity: 1, height: 'auto', marginTop: 20 }}
      exit={{ opacity: 0, height: 0, marginTop: 0 }}
      className="overflow-hidden"
      role="alert"
    >
      <div
        className={`flex gap-3 rounded-2xl p-4 ring-1 ${
          bilgi ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-rose-50 text-rose-900 ring-rose-200'
        }`}
      >
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            bilgi ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-600'
          }`}
        >
          {bilgi ? <SaatIkon className="h-4 w-4" /> : <UyariIkon className="h-4 w-4" />}
        </span>
        <div className="text-sm leading-relaxed">
          <p className="font-semibold">
            {hata.tur === 'hazirlanmadi'
              ? 'Belgeniz henüz hazır değil'
              : hata.tur === 'bulunamadi'
                ? 'Başvuru bulunamadı'
                : 'Sorgu tamamlanamadı'}
          </p>
          <p className={`mt-0.5 ${bilgi ? 'text-amber-800' : 'text-rose-800'}`}>
            {hata.tur === 'hazirlanmadi'
              ? 'Başvurunuz alındı. Sınav bilgileri girildiğinde belgenizi buradan görüntüleyebilirsiniz; sınav tarihine yakın tekrar deneyiniz.'
              : hata.mesaj}
          </p>
          {hata.tur === 'bulunamadi' && (
            <Link href="/" className="mt-2 inline-flex items-center gap-1 font-semibold text-rose-700 hover:text-rose-900">
              Başvuru yapmak için ana sayfaya git <OkIkon className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  )
}

// ---------------------------------------------------------------------------
// Belge ekranı
// ---------------------------------------------------------------------------

function BelgeEkrani({ belge, onYeni }: { belge: SinavGirisBelgesi; onYeni: () => void }) {
  const belgeNo = belge.id.slice(-8).toUpperCase()
  const bugun = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
  const haritaUrl = belge.sinavAdresi
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(belge.sinavAdresi)}`
    : null

  const anaBilgiler: { etiket: string; deger: string; vurgu?: boolean }[] = [
    ...(belge.sinavTarihi ? [{ etiket: 'Sınav tarihi', deger: belge.sinavTarihi }] : []),
    { etiket: 'Sınav saati', deger: belge.sinavSaati },
    ...(belge.sinavSalonu ? [{ etiket: 'Salon', deger: belge.sinavSalonu }] : []),
    { etiket: 'Sıra no', deger: belge.siraNumarasi, vurgu: true },
  ]

  return (
    <>
      {/* Üst çubuk (yazdırmada gizli) */}
      <div className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/85 backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <button type="button" onClick={onYeni} className="btn-hayalet -ml-2">
            <GeriIkon className="h-4 w-4" />
            <span className="hidden sm:inline">Yeni sorgulama</span>
            <span className="sm:hidden">Geri</span>
          </button>
          <button type="button" onClick={() => window.print()} className="btn-birincil">
            <YaziciIkon className="h-4 w-4" />
            Yazdır / PDF kaydet
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10 print:max-w-none print:p-0">
        <div className="mb-5 flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200 print:hidden">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
            <TikIkon className="h-4 w-4" />
          </span>
          <p>
            <span className="font-semibold">Belgeniz hazır.</span> Sınav günü yazdırılmış hâlini ya da telefonunuzdaki
            görüntüsünü yanınızda bulundurunuz.
          </p>
        </div>

        <article className="belge overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-900/10 ring-1 ring-slate-200/80 print:rounded-2xl print:shadow-none">
          {/* Başlık bandı */}
          <header className="relative overflow-hidden bg-brand-950 px-6 pb-6 pt-6 text-white sm:px-8 sm:pt-7">
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(520px 260px at 0% 0%, rgba(35,153,159,.55), transparent 65%), radial-gradient(420px 220px at 100% 0%, rgba(62,181,186,.25), transparent 60%)',
              }}
              aria-hidden
            />
            <div className="relative flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="" className="h-11 w-11 rounded-full ring-2 ring-white/20" />
                <div className="leading-tight">
                  <p className="whitespace-nowrap font-bold">Karbon Kurs Plus</p>
                  <p className="text-xs text-brand-200/90">{belge.kurumSube} Şubesi</p>
                </div>
              </div>
              <p className="hidden shrink-0 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-100 ring-1 ring-white/15 sm:block print:block">
                Sınav Giriş Belgesi
              </p>
            </div>
            <p className="relative mt-6 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-300 sm:hidden print:hidden">
              Sınav Giriş Belgesi
            </p>
            <h1 className="relative mt-1 sm:mt-6 text-2xl font-extrabold leading-tight tracking-tight sm:text-[28px]">
              {belge.sinavSecimi || 'Bursluluk Sınavı'}
            </h1>
            {belge.oturum && <p className="relative mt-1.5 text-sm text-brand-100/90">{belge.oturum}</p>}
          </header>

          {/* Ana bilgiler */}
          <div
            className={`grid grid-cols-2 gap-px bg-slate-200 ${
              anaBilgiler.length === 4 ? 'sm:grid-cols-4' : anaBilgiler.length === 3 ? 'sm:grid-cols-3' : ''
            }`}
          >
            {anaBilgiler.map((b) => (
              <div key={b.etiket} className={`px-5 py-4 odd:last:col-span-2 sm:px-6 sm:odd:last:col-span-1 ${b.vurgu ? 'bg-brand-50' : 'bg-white'}`}>
                <p className={`text-[11px] font-semibold uppercase tracking-wider ${b.vurgu ? 'text-brand-700' : 'text-slate-500'}`}>
                  {b.etiket}
                </p>
                <p
                  className={`mt-1 font-bold tabular-nums break-words ${
                    b.vurgu ? 'text-3xl text-brand-700' : 'text-lg text-slate-900'
                  }`}
                >
                  {b.deger}
                </p>
              </div>
            ))}
          </div>

          {/* Delik çizgi */}
          <div className="relative flex items-center" aria-hidden>
            <span className="absolute -left-3 h-6 w-6 rounded-full bg-[#f4f7f8] ring-1 ring-slate-200/80 print:hidden" />
            <span className="mx-6 w-full border-t-2 border-dashed border-slate-200" />
            <span className="absolute -right-3 h-6 w-6 rounded-full bg-[#f4f7f8] ring-1 ring-slate-200/80 print:hidden" />
          </div>

          <div className="space-y-6 px-6 py-6 sm:px-8 sm:py-7">
            {/* Öğrenci */}
            <section>
              <BolumBaslik>Öğrenci</BolumBaslik>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4">
                <Bilgi etiket="Ad soyad" deger={belge.ogrenciAdSoyad} genis />
                <Bilgi etiket="TC Kimlik No" deger={belge.ogrenciTc} mono />
                <Bilgi etiket="Sınıf" deger={belge.ogrenciSinifi} />
                <Bilgi etiket="Okul" deger={belge.okul} genis />
              </dl>
            </section>

            {belge.sinavAdresi && (
              <section>
                <BolumBaslik>Sınav yeri</BolumBaslik>
                <div className="mt-3 flex items-start gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
                  <KonumIkon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-medium leading-relaxed text-slate-900">{belge.sinavAdresi}</p>
                    {haritaUrl && (
                      <a
                        href={haritaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-900 print:hidden"
                      >
                        Yol tarifi al <OkIkon className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                </div>
              </section>
            )}

            {belge.digerNotlar && (
              <section>
                <BolumBaslik>Notlar</BolumBaslik>
                <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{belge.digerNotlar}</p>
              </section>
            )}

            <section className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <UyariIkon className="h-4 w-4" /> Sınav günü unutmayın
              </p>
              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-amber-900/90">
                <li className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                  Bu belgeyi sınav günü yanınızda bulundurunuz.
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                  Sınav salonuna girişte belgeyi görevliye teslim ediniz.
                </li>
              </ul>
            </section>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3 text-xs text-slate-500 sm:px-8">
            <span>
              Belge no: <span className="font-mono font-semibold text-slate-700">{belgeNo}</span>
            </span>
            <span>Görüntülenme: {bugun}</span>
          </footer>
        </article>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="btn-birincil h-12 text-[15px]">
            <YaziciIkon className="h-5 w-5" />
            Yazdır / PDF olarak kaydet
          </button>
          <button type="button" onClick={onYeni} className="btn-ikincil h-12 text-[15px]">
            Başka bir öğrenci sorgula
          </button>
        </div>
      </main>
    </>
  )
}

// ---------------------------------------------------------------------------
// Küçük bileşenler
// ---------------------------------------------------------------------------

function Hero({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-hidden bg-brand-950">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(900px 420px at 12% -10%, rgba(35,153,159,.55), transparent 60%), radial-gradient(700px 360px at 95% 10%, rgba(62,181,186,.28), transparent 60%)',
        }}
        aria-hidden
      />
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 0%, black, transparent)',
        }}
        aria-hidden
      />
      <header className="relative mx-auto flex h-16 max-w-xl items-center justify-between px-4 sm:h-20 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-10 w-10 rounded-full ring-2 ring-white/15" />
          <span className="leading-tight">
            <span className="block text-[15px] font-bold text-white">Karbon Kurs Plus</span>
            <span className="block text-xs text-brand-200/80">Rize · Trabzon</span>
          </span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
        >
          <GeriIkon className="h-4 w-4" /> Ana sayfa
        </Link>
      </header>
      <div className="relative mx-auto max-w-xl px-4 pb-36 pt-8 sm:px-6 sm:pb-40 sm:pt-12">{children}</div>
    </div>
  )
}

function BilgiMaddesi({ ikon, baslik, children }: { ikon: ReactNode; baslik: string; children: ReactNode }) {
  return (
    <li className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
        {ikon}
      </span>
      <p className="mt-3 text-sm font-semibold text-slate-900">{baslik}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">{children}</p>
    </li>
  )
}

function BolumBaslik({ children }: { children: ReactNode }) {
  return <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{children}</h2>
}

function Bilgi({ etiket, deger, genis, mono }: { etiket: string; deger: string; genis?: boolean; mono?: boolean }) {
  return (
    <div className={genis ? 'col-span-2 sm:col-span-1' : ''}>
      <dt className="text-xs text-slate-500">{etiket}</dt>
      <dd className={`mt-0.5 break-words text-[15px] font-semibold text-slate-900 ${mono ? 'tabular-nums tracking-wider' : ''}`}>
        {deger}
      </dd>
    </div>
  )
}

function Spinner() {
  return (
    <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

type IkonProps = { className?: string }
const Svg = ({ className, children }: IkonProps & { children: ReactNode }) => (
  <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
    {children}
  </svg>
)
const BiletIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path d="M4 3a2 2 0 00-2 2v1.5a1.5 1.5 0 010 3V11a1.5 1.5 0 010 3v1a2 2 0 002 2h12a2 2 0 002-2v-1a1.5 1.5 0 010-3V9.5a1.5 1.5 0 010-3V5a2 2 0 00-2-2H4z" />
  </Svg>
)
const KimlikIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M1 6a3 3 0 013-3h12a3 3 0 013 3v8a3 3 0 01-3 3H4a3 3 0 01-3-3V6zm4 1.5a2 2 0 114 0 2 2 0 01-4 0zm2 3a4 4 0 00-3.665 2.395.75.75 0 00.416 1A8.98 8.98 0 007 14.5a8.98 8.98 0 003.249-.604.75.75 0 00.416-1.001A4.001 4.001 0 007 10.5zm5-3.75a.75.75 0 01.75-.75h2.5a.75.75 0 010 1.5h-2.5a.75.75 0 01-.75-.75zm0 6.5a.75.75 0 01.75-.75h2.5a.75.75 0 010 1.5h-2.5a.75.75 0 01-.75-.75zm.75-4a.75.75 0 000 1.5h2.5a.75.75 0 000-1.5h-2.5z"
      clipRule="evenodd"
    />
  </Svg>
)
const TikIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
      clipRule="evenodd"
    />
  </Svg>
)
const OkIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M3 10a.75.75 0 01.75-.75h10.64l-4.22-4.22a.75.75 0 111.06-1.06l5.5 5.5a.75.75 0 010 1.06l-5.5 5.5a.75.75 0 11-1.06-1.06l4.22-4.22H3.75A.75.75 0 013 10z"
      clipRule="evenodd"
    />
  </Svg>
)
const GeriIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M17 10a.75.75 0 01-.75.75H5.612l4.158 3.96a.75.75 0 11-1.04 1.08l-5.5-5.25a.75.75 0 010-1.08l5.5-5.25a.75.75 0 111.04 1.08L5.612 9.25H16.25A.75.75 0 0117 10z"
      clipRule="evenodd"
    />
  </Svg>
)
const YaziciIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M5 2.75C5 1.784 5.784 1 6.75 1h6.5c.966 0 1.75.784 1.75 1.75v3.552c.377.046.752.097 1.126.153A2.212 2.212 0 0118 8.653v4.097A2.25 2.25 0 0115.75 15h-.241l.305 1.984A1.75 1.75 0 0114.084 19H5.915a1.75 1.75 0 01-1.73-2.016L4.492 15H4.25A2.25 2.25 0 012 12.75V8.653c0-1.082.775-2.034 1.874-2.198.374-.056.75-.107 1.127-.153L5 6.25v-3.5zm8.5 3.397a41.533 41.533 0 00-7 0V2.75a.25.25 0 01.25-.25h6.5a.25.25 0 01.25.25v3.397zM6.608 12.5a.25.25 0 00-.247.212l-.693 4.5a.25.25 0 00.247.288h8.17a.25.25 0 00.246-.288l-.692-4.5a.25.25 0 00-.247-.212H6.608z"
      clipRule="evenodd"
    />
  </Svg>
)
const TakvimIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M5.75 2a.75.75 0 01.75.75V4h7V2.75a.75.75 0 011.5 0V4h.25A2.75 2.75 0 0118 6.75v8.5A2.75 2.75 0 0115.25 18H4.75A2.75 2.75 0 012 15.25v-8.5A2.75 2.75 0 014.75 4H5V2.75A.75.75 0 015.75 2zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75z"
      clipRule="evenodd"
    />
  </Svg>
)
const KilitIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
      clipRule="evenodd"
    />
  </Svg>
)
const SaatIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z"
      clipRule="evenodd"
    />
  </Svg>
)
const UyariIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
      clipRule="evenodd"
    />
  </Svg>
)
const KonumIkon = (p: IkonProps) => (
  <Svg {...p}>
    <path
      fillRule="evenodd"
      d="M9.69 18.933l.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 00.281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 103 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 002.273 1.765 11.842 11.842 0 00.976.544l.062.029.018.008.006.003zM10 11.25a2.25 2.25 0 100-4.5 2.25 2.25 0 000 4.5z"
      clipRule="evenodd"
    />
  </Svg>
)
