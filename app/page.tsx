import Link from 'next/link'
import { subeDurumu, type SubeDurum } from '@/lib/sube-durum'
import { SUBE_KODLARI } from '@/lib/subeler/tanim'

// Şube durumu (form açık/kapalı, sınavlar) süper admin panelinden anlık değişir
export const dynamic = 'force-dynamic'

const AYLAR_KISA = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

function tarihParcala(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return { gun: d, ay: AYLAR_KISA[m - 1], yil: y, haftaGunu: GUNLER[dt.getUTCDay()] }
}

async function durumlariGetir(): Promise<(SubeDurum | { kod: (typeof SUBE_KODLARI)[number]; hata: true })[]> {
  return Promise.all(
    SUBE_KODLARI.map(async (kod) => {
      try {
        return await subeDurumu(kod)
      } catch (e) {
        console.error(`[Giriş] ${kod} şube durumu alınamadı:`, e)
        return { kod, hata: true as const }
      }
    })
  )
}

export default async function HomePage() {
  const durumlar = await durumlariGetir()
  const acikVar = durumlar.some((d) => !('hata' in d) && d.basvuruAcik)

  return (
    <div className="min-h-screen bg-[#f4f7f8] text-slate-900">
      {/* Hero */}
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

        <header className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:h-20 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-10 w-10 rounded-full ring-2 ring-white/15 sm:h-11 sm:w-11" />
            <span className="leading-tight">
              <span className="block text-[15px] font-bold text-white sm:text-base">Karbon Kurs Plus</span>
              <span className="block text-xs text-brand-200/80">Rize · Trabzon</span>
            </span>
          </Link>
          <Link
            href="/sinav-giris-belgesi"
            className="hidden items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15 sm:inline-flex"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
              <path d="M4 3a2 2 0 00-2 2v1.5a1.5 1.5 0 010 3V11a1.5 1.5 0 010 3v1a2 2 0 002 2h12a2 2 0 002-2v-1a1.5 1.5 0 010-3V9.5a1.5 1.5 0 010-3V5a2 2 0 00-2-2H4z" />
            </svg>
            Sınav Giriş Belgesi
          </Link>
        </header>

        <div className="relative mx-auto max-w-6xl px-4 pb-36 pt-10 sm:px-6 sm:pb-44 sm:pt-16">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-100 ring-1 ring-white/15">
            <span className={`h-1.5 w-1.5 rounded-full ${acikVar ? 'animate-pulse bg-emerald-400' : 'bg-slate-400'}`} />
            {acikVar ? 'Başvurular devam ediyor' : 'Bursluluk sınavı başvuruları'}
          </p>
          <h1 className="mt-4 max-w-3xl text-[34px] font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[58px]">
            Geleceğine bir adım at:{' '}
            <span className="bg-gradient-to-r from-brand-200 to-brand-400 bg-clip-text text-transparent">
              Bursluluk Sınavı
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-brand-100/85 sm:text-lg">
            Şubeni seç, formu doldur, başvurunu birkaç dakikada tamamla. Sınav bilgilendirmeleri veli telefonuna
            iletilir.
          </p>
        </div>
      </div>

      {/* Şube kartları */}
      <main className="relative mx-auto -mt-28 max-w-6xl px-4 pb-16 sm:-mt-32 sm:px-6">
        <h2 className="sr-only">Şube seçimi</h2>
        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
          {durumlar.map((d) => (
            <SubeKarti key={d.kod} durum={d} />
          ))}
        </div>

        {/* Nasıl işler */}
        <section className="mt-16 sm:mt-20" aria-labelledby="nasil">
          <h2 id="nasil" className="text-center text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Başvuru üç adımda tamamlanır
          </h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              ['Şubeni seç', 'Rize veya Trabzon şubesinden açık olan sınavı seç.'],
              ['Formu doldur', 'Öğrenci, veli ve adres bilgilerini yaklaşık 3 dakikada gir.'],
              ['Kontrol et, gönder', 'Özeti kontrol et ve başvurunu onayla. Hepsi bu kadar.'],
            ].map(([baslik, metin], i) => (
              <li key={baslik} className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-base font-bold text-brand-700 ring-1 ring-brand-100">
                  {i + 1}
                </span>
                <p className="mt-4 font-semibold text-slate-900">{baslik}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{metin}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Sınav giriş belgesi */}
        <section className="mt-10 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-brand-900 p-6 text-white shadow-xl shadow-brand-900/10 sm:mt-12 sm:p-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">Başvurunu yaptın mı?</h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-brand-100/90 sm:text-[15px]">
                Sınav günü yaklaştığında öğrencinin TC Kimlik No&apos;su ile sınav giriş belgesini görüntüleyip
                yazdırabilirsin.
              </p>
            </div>
            <Link
              href="/sinav-giris-belgesi"
              className="group inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 text-[15px] font-semibold text-brand-800 shadow-lg transition hover:bg-brand-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
            >
              Sınav giriş belgesi sorgula
              <Ok />
            </Link>
          </div>
        </section>

        <footer className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} Karbon Kurs Plus · Tüm hakları saklıdır</p>
          <div className="flex gap-4">
            <Link href="/kvkk" className="hover:text-slate-800">
              KVKK Aydınlatma Metni
            </Link>
            <Link href="/admin/login" className="hover:text-slate-800">
              Yönetici girişi
            </Link>
          </div>
        </footer>
      </main>
    </div>
  )
}

function Ok() {
  return (
    <svg className="h-5 w-5 transition-transform group-hover:translate-x-0.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path
        fillRule="evenodd"
        d="M3 10a.75.75 0 01.75-.75h10.64l-4.22-4.22a.75.75 0 111.06-1.06l5.5 5.5a.75.75 0 010 1.06l-5.5 5.5a.75.75 0 11-1.06-1.06l4.22-4.22H3.75A.75.75 0 013 10z"
        clipRule="evenodd"
      />
    </svg>
  )
}

function SubeKarti({ durum }: { durum: SubeDurum | { kod: string; hata: true } }) {
  const ad = durum.kod === 'rize' ? 'Rize' : 'Trabzon'

  if ('hata' in durum) {
    return (
      <article className="flex flex-col rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
        <SubeBaslik ad={ad} />
        <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
          Şube bilgileri şu an yüklenemedi. Lütfen birkaç dakika sonra sayfayı yenileyiniz.
        </p>
      </article>
    )
  }

  const acik = durum.basvuruAcik
  return (
    <article
      className={`group relative flex flex-col rounded-3xl border bg-white p-6 shadow-xl transition sm:p-8 ${
        acik
          ? 'border-brand-100 shadow-brand-900/10 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-brand-900/15'
          : 'border-slate-200/80 shadow-slate-900/5'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <SubeBaslik ad={ad} />
        {acik ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Başvurular açık
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
            <span className="h-2 w-2 rounded-full bg-slate-400" />
            Başvurular kapalı
          </span>
        )}
      </div>

      <div className="mt-6 flex-1">
        {acik ? (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {durum.sinavlar.length > 1 ? 'Başvuruya açık sınavlar' : 'Başvuruya açık sınav'}
            </p>
            <ul className="mt-3 space-y-2.5">
              {durum.sinavlar.map((s) => {
                const t = tarihParcala(s.tarih)
                return (
                  <li key={s.id} className="flex items-center gap-4 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-center shadow-sm ring-1 ring-slate-200">
                      <span className="text-lg font-extrabold leading-none text-brand-700">{t.gun}</span>
                      <span className="mt-0.5 text-[11px] font-semibold uppercase text-slate-500">{t.ay}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{s.ad}</p>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {s.tarihMetni ? (
                          <span className="font-semibold">{s.tarihMetni}</span>
                        ) : (
                          <>
                            {t.haftaGunu} · <span className="font-semibold tabular-nums">{s.saat}</span>
                          </>
                        )}
                        {s.oturumlar.length > 1 && <span> · {s.oturumlar.length} oturum</span>}
                        {s.yer && <span className="text-slate-500"> · {s.yer}</span>}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <div className="rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-100">
            <p className="font-semibold text-slate-800">Şu anda başvuru alınmıyor</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Yeni bursluluk sınavı tarihleri açıklandığında başvurular bu sayfadan başlayacaktır.
            </p>
          </div>
        )}
      </div>

      {acik ? (
        <Link
          href={`/basvuru/${durum.kod}`}
          className="mt-6 flex h-14 items-center justify-center gap-2 rounded-xl bg-brand-600 text-base font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 active:scale-[0.99]"
        >
          {ad} şubesine başvur
          <Ok />
        </Link>
      ) : (
        <span className="mt-6 flex h-14 cursor-not-allowed items-center justify-center rounded-xl bg-slate-100 text-base font-semibold text-slate-400">
          Başvurular kapalı
        </span>
      )}
    </article>
  )
}

function SubeBaslik({ ad }: { ad: string }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s-7-6.2-7-11.5A7 7 0 0112 2.5a7 7 0 017 7C19 14.8 12 21 12 21z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
      </span>
      <div>
        <p className="text-2xl font-extrabold tracking-tight text-slate-900">{ad}</p>
        <p className="text-sm text-slate-500">Karbon Kurs Plus {ad} Şubesi</p>
      </div>
    </div>
  )
}
