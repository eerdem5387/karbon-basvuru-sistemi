'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { AnimatePresence, motion } from 'framer-motion'
import { SUBE_ADLARI, tarihEtiketi } from '@/lib/subeler/tanim'
import type { YonetimOturum, YonetimSinav } from '@/lib/yonetim-sinav'

type SubeOzet = {
  kurumSube: string
  kod: string
  siniflar: string[]
  formAktif: boolean
  aktifSinav: number
  toplamSinav: number
  basvuruSayisi: number
  basvuruAcik: boolean
}

type Yonetici = {
  id: string
  email: string
  name: string
  rol: string
  kurumSube: string | null
  createdAt: string
}

type Sekme = 'formlar' | 'sinavlar' | 'yoneticiler'

async function istek<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    cache: 'no-store',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'İşlem başarısız')
  return data as T
}

export default function YonetimSayfasi() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const isSuper = session?.user?.rol === 'SUPER_ADMIN'

  const [sekme, setSekme] = useState<Sekme>('formlar')
  const [subeler, setSubeler] = useState<SubeOzet[]>([])
  const [sinavlar, setSinavlar] = useState<YonetimSinav[]>([])
  const [yoneticiler, setYoneticiler] = useState<Yonetici[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [bildirim, setBildirim] = useState<{ tur: 'ok' | 'hata'; metin: string } | null>(null)
  const [mesgul, setMesgul] = useState<string | null>(null)

  const bildir = useCallback((tur: 'ok' | 'hata', metin: string) => {
    setBildirim({ tur, metin })
    window.setTimeout(() => setBildirim((b) => (b?.metin === metin ? null : b)), 3500)
  }, [])

  const yenile = useCallback(async () => {
    try {
      const [s, sn, y] = await Promise.all([
        istek<SubeOzet[]>('/api/yonetim/subeler'),
        istek<YonetimSinav[]>('/api/yonetim/sinavlar'),
        istek<Yonetici[]>('/api/yonetim/adminler'),
      ])
      setSubeler(s)
      setSinavlar(sn)
      setYoneticiler(y)
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'Veriler yüklenemedi')
    } finally {
      setYukleniyor(false)
    }
  }, [bildir])

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/admin/login')
    else if (status === 'authenticated' && !isSuper) router.push('/admin/dashboard')
    else if (status === 'authenticated') yenile()
  }, [status, isSuper, router, yenile])

  // --- İşlemler --------------------------------------------------------------
  const formDegistir = async (s: SubeOzet) => {
    setMesgul(`form-${s.kurumSube}`)
    try {
      await istek('/api/yonetim/subeler', {
        method: 'PATCH',
        body: JSON.stringify({ kurumSube: s.kurumSube, basvuruAktif: !s.formAktif }),
      })
      bildir('ok', `${s.kurumSube} başvuru formu ${!s.formAktif ? 'açıldı' : 'kapatıldı'}`)
      await yenile()
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'İşlem başarısız')
    } finally {
      setMesgul(null)
    }
  }

  const sinavGuncelle = async (s: YonetimSinav, data: Partial<YonetimSinav>, mesaj: string) => {
    setMesgul(`sinav-${s.id}`)
    try {
      await istek(`/api/yonetim/sinavlar/${s.id}`, { method: 'PATCH', body: JSON.stringify(data) })
      bildir('ok', mesaj)
      await yenile()
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'İşlem başarısız')
    } finally {
      setMesgul(null)
    }
  }

  const sinavSil = async (s: YonetimSinav) => {
    if (!window.confirm(`"${s.ad}" (${s.kurumSube}) sınavı silinsin mi? Bu işlem geri alınamaz.`)) return
    setMesgul(`sinav-${s.id}`)
    try {
      await istek(`/api/yonetim/sinavlar/${s.id}`, { method: 'DELETE' })
      bildir('ok', 'Sınav silindi')
      await yenile()
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'Silinemedi')
    } finally {
      setMesgul(null)
    }
  }

  const oturumGuncelle = async (o: YonetimOturum, data: Partial<YonetimOturum>, mesaj: string) => {
    setMesgul(`oturum-${o.id}`)
    try {
      await istek(`/api/yonetim/oturumlar/${o.id}`, { method: 'PATCH', body: JSON.stringify(data) })
      bildir('ok', mesaj)
      await yenile()
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'İşlem başarısız')
    } finally {
      setMesgul(null)
    }
  }

  const oturumSil = async (o: YonetimOturum) => {
    if (!window.confirm(`"${o.ad}" (${tarihEtiketi(o.tarih)} ${o.saat}) oturumu silinsin mi?`)) return
    setMesgul(`oturum-${o.id}`)
    try {
      await istek(`/api/yonetim/oturumlar/${o.id}`, { method: 'DELETE' })
      bildir('ok', 'Oturum silindi')
      await yenile()
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'Silinemedi')
    } finally {
      setMesgul(null)
    }
  }

  const yoneticiSil = async (y: Yonetici) => {
    if (!window.confirm(`${y.name} (${y.email}) yöneticisi silinsin mi?`)) return
    try {
      await istek(`/api/yonetim/adminler/${y.id}`, { method: 'DELETE' })
      bildir('ok', 'Yönetici silindi')
      await yenile()
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'Silinemedi')
    }
  }

  const sifreSifirla = async (y: Yonetici) => {
    const sifre = window.prompt(`${y.email} için yeni şifre (en az 8 karakter):`)
    if (!sifre) return
    try {
      await istek(`/api/yonetim/adminler/${y.id}`, { method: 'PATCH', body: JSON.stringify({ password: sifre }) })
      bildir('ok', 'Şifre güncellendi')
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'Şifre güncellenemedi')
    }
  }

  // --- Modallar ----------------------------------------------------------------
  const [sinavModal, setSinavModal] = useState<{ mod: 'yeni'; sube: string } | { mod: 'duzenle'; sinav: YonetimSinav } | null>(null)
  const [oturumModal, setOturumModal] = useState<
    { mod: 'yeni'; sinav: YonetimSinav } | { mod: 'duzenle'; sinav: YonetimSinav; oturum: YonetimOturum } | null
  >(null)
  const [yoneticiModal, setYoneticiModal] = useState(false)
  const [sinavSubeFiltre, setSinavSubeFiltre] = useState<string>('Tümü')

  const gosterilenSinavlar = useMemo(
    () => sinavlar.filter((s) => sinavSubeFiltre === 'Tümü' || s.kurumSube === sinavSubeFiltre),
    [sinavlar, sinavSubeFiltre]
  )

  if (status !== 'authenticated' || !isSuper || yukleniyor) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-10 w-10 rounded-full" />
            <div>
              <h1 className="text-lg font-bold text-slate-900">Süper Admin Paneli</h1>
              <p className="text-sm text-slate-500">Hoş geldiniz, {session?.user?.name}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {SUBE_ADLARI.map((s) => (
              <Link
                key={s}
                href={`/admin/dashboard?sube=${s}`}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {s} başvuruları
              </Link>
            ))}
            <button
              type="button"
              onClick={() => signOut({ redirect: true, callbackUrl: '/admin/login' })}
              className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Çıkış
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 px-4 sm:px-6" aria-label="Yönetim sekmeleri">
          {(
            [
              ['formlar', 'Başvuru formları'],
              ['sinavlar', `Sınavlar (${sinavlar.filter((s) => !s.arsivde).length})`],
              ['yoneticiler', `Yöneticiler (${yoneticiler.length})`],
            ] as const
          ).map(([id, ad]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSekme(id)}
              className={`-mb-px border-b-2 px-4 py-3 text-sm font-semibold transition ${
                sekme === id ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {ad}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* ---------------- FORMLAR ---------------- */}
        {sekme === 'formlar' && (
          <div className="grid gap-5 md:grid-cols-2">
            {subeler.map((s) => (
              <section key={s.kurumSube} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{s.kurumSube} şubesi</h2>
                    <p className="mt-1 text-sm text-slate-500">Başvuru formu</p>
                  </div>
                  <Anahtar
                    acik={s.formAktif}
                    mesgul={mesgul === `form-${s.kurumSube}`}
                    etiket={`${s.kurumSube} başvuru formu`}
                    onClick={() => formDegistir(s)}
                  />
                </div>

                <div
                  className={`mt-5 rounded-xl p-4 text-sm ring-1 ${
                    s.basvuruAcik
                      ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                      : s.formAktif
                        ? 'bg-amber-50 text-amber-800 ring-amber-200'
                        : 'bg-slate-50 text-slate-600 ring-slate-200'
                  }`}
                >
                  {s.basvuruAcik ? (
                    <p>
                      <strong>Başvuru alınıyor.</strong> Form {s.aktifSinav} aktif sınav ile yayında.
                    </p>
                  ) : s.formAktif ? (
                    <p>
                      <strong>Form açık ama başvuru alınmıyor:</strong> başvuruya açık sınav yok. Sınavlar sekmesinden
                      bir sınavı aktif yapın.
                    </p>
                  ) : (
                    <p>
                      <strong>Form kapalı.</strong> Ziyaretçiler &quot;Başvurular kapalı&quot; mesajını görür.
                    </p>
                  )}
                </div>

                <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
                  {[
                    ['Aktif sınav', s.aktifSinav],
                    ['Güncel sınav', s.toplamSinav],
                    ['Başvuru', s.basvuruSayisi],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-slate-50 py-3">
                      <dd className="text-2xl font-bold text-slate-900">{v}</dd>
                      <dt className="text-xs text-slate-500">{k}</dt>
                    </div>
                  ))}
                </dl>

                <div className="mt-5 flex flex-wrap gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setSinavSubeFiltre(s.kurumSube)
                      setSekme('sinavlar')
                    }}
                    className="rounded-lg bg-brand-600 px-3 py-2 font-semibold text-white hover:bg-brand-700"
                  >
                    Sınavları yönet
                  </button>
                  <Link
                    href={`/basvuru/${s.kod}`}
                    target="_blank"
                    className="rounded-lg border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Formu görüntüle ↗
                  </Link>
                </div>
              </section>
            ))}
          </div>
        )}

        {/* ---------------- SINAVLAR ---------------- */}
        {sekme === 'sinavlar' && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-lg bg-white p-1 ring-1 ring-slate-200">
                {['Tümü', ...SUBE_ADLARI].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSinavSubeFiltre(s)}
                    className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                      sinavSubeFiltre === s ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setSinavModal({ mod: 'yeni', sube: sinavSubeFiltre === 'Tümü' ? 'Rize' : sinavSubeFiltre })
                }
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                + Yeni sınav
              </button>
            </div>

            {gosterilenSinavlar.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
                Henüz sınav yok. &quot;Yeni sınav&quot; ile ilk sınavı oluşturun.
              </div>
            ) : (
              <ul className="space-y-3">
                {gosterilenSinavlar.map((s) => (
                  <li
                    key={s.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm sm:p-5 ${
                      s.arsivde ? 'border-slate-200 opacity-70' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                            {s.kurumSube}
                          </span>
                          {s.arsivde && (
                            <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">
                              Geçmiş
                            </span>
                          )}
                          <h3 className="font-semibold text-slate-900">{s.ad}</h3>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">
                          {tarihEtiketi(s.tarih)} · <span className="font-semibold">{s.saat}</span>
                          {s.yer && <span className="text-slate-500"> · {s.yer}</span>}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {s.siniflar.length ? s.siniflar.join(', ') : 'Tüm sınıflar'} ·{' '}
                          <strong className="text-slate-700">{s.basvuruSayisi}</strong> başvuru
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {!s.arsivde && (
                          <Anahtar
                            acik={s.aktif}
                            mesgul={mesgul === `sinav-${s.id}`}
                            etiket={`${s.ad} başvuruya açık`}
                            yazi={s.aktif ? 'Başvuruya açık' : 'Kapalı'}
                            onClick={() =>
                              sinavGuncelle(s, { aktif: !s.aktif }, `"${s.ad}" ${!s.aktif ? 'başvuruya açıldı' : 'kapatıldı'}`)
                            }
                          />
                        )}
                        <div className="flex gap-1.5 text-sm">
                          <button
                            type="button"
                            onClick={() => setSinavModal({ mod: 'duzenle', sinav: s })}
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Düzenle
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sinavGuncelle(
                                s,
                                { arsivde: !s.arsivde },
                                s.arsivde ? `"${s.ad}" güncel sınavlara geri alındı` : `"${s.ad}" geçmişe alındı`
                              )
                            }
                            title={
                              s.arsivde
                                ? 'Başvuruları tekrar ana listede görünür'
                                : 'Başvuruları "Yedek" listesine taşınır ve sınav kapanır'
                            }
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {s.arsivde ? 'Geri al' : 'Geçmişe al'}
                          </button>
                          {s.basvuruSayisi === 0 && (
                            <button
                              type="button"
                              onClick={() => sinavSil(s)}
                              className="rounded-lg border border-rose-200 px-2.5 py-1.5 font-medium text-rose-700 hover:bg-rose-50"
                            >
                              Sil
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <OturumListesi
                      sinav={s}
                      mesgul={mesgul}
                      onEkle={() => setOturumModal({ mod: 'yeni', sinav: s })}
                      onDuzenle={(o) => setOturumModal({ mod: 'duzenle', sinav: s, oturum: o })}
                      onAktif={(o) =>
                        oturumGuncelle(o, { aktif: !o.aktif }, `"${o.ad}" ${!o.aktif ? 'formda açıldı' : 'formda kapatıldı'}`)
                      }
                      onSil={oturumSil}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* ---------------- YÖNETİCİLER ---------------- */}
        {sekme === 'yoneticiler' && (
          <div>
            <div className="mb-5 flex justify-end">
              <button
                type="button"
                onClick={() => setYoneticiModal(true)}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                + Yeni yönetici
              </button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Ad</th>
                    <th className="px-4 py-3">E-posta</th>
                    <th className="px-4 py-3">Yetki</th>
                    <th className="px-4 py-3 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {yoneticiler.map((y) => (
                    <tr key={y.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {y.name}
                        {y.id === session?.user?.id && <span className="ml-2 text-xs text-slate-400">(siz)</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{y.email}</td>
                      <td className="px-4 py-3">
                        {y.rol === 'SUPER_ADMIN' ? (
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                            Süper admin
                          </span>
                        ) : (
                          <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">
                            {y.kurumSube} şube admini
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => sifreSifirla(y)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Şifre
                          </button>
                          {y.id !== session?.user?.id && (
                            <button
                              type="button"
                              onClick={() => yoneticiSil(y)}
                              className="rounded-lg border border-rose-200 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50"
                            >
                              Sil
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      <AnimatePresence>
        {bildirim && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            role="status"
            className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${
              bildirim.tur === 'ok' ? 'bg-slate-900' : 'bg-rose-600'
            }`}
          >
            {bildirim.metin}
          </motion.div>
        )}
      </AnimatePresence>

      {sinavModal && (
        <SinavModal
          baslangic={sinavModal}
          subeler={subeler}
          onKapat={() => setSinavModal(null)}
          onKaydedildi={async (mesaj) => {
            setSinavModal(null)
            bildir('ok', mesaj)
            await yenile()
          }}
        />
      )}
      {oturumModal && (
        <OturumModal
          baslangic={oturumModal}
          onKapat={() => setOturumModal(null)}
          onKaydedildi={async (mesaj) => {
            setOturumModal(null)
            bildir('ok', mesaj)
            await yenile()
          }}
        />
      )}
      {yoneticiModal && (
        <YoneticiModal
          onKapat={() => setYoneticiModal(false)}
          onKaydedildi={async () => {
            setYoneticiModal(false)
            bildir('ok', 'Yönetici oluşturuldu')
            await yenile()
          }}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
function Anahtar({
  acik,
  mesgul,
  etiket,
  yazi,
  onClick,
}: {
  acik: boolean
  mesgul?: boolean
  etiket: string
  yazi?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={acik}
      aria-label={etiket}
      disabled={mesgul}
      onClick={onClick}
      className="group inline-flex items-center gap-2.5 disabled:cursor-wait disabled:opacity-60"
    >
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 rounded-full transition ${
          acik ? 'bg-emerald-500' : 'bg-slate-300'
        } group-focus-visible:ring-4 group-focus-visible:ring-brand-500/30`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${acik ? 'left-[22px]' : 'left-0.5'}`}
        />
      </span>
      <span className={`text-sm font-semibold ${acik ? 'text-emerald-700' : 'text-slate-500'}`}>
        {yazi ?? (acik ? 'Açık' : 'Kapalı')}
      </span>
    </button>
  )
}

function Modal({ baslik, onKapat, children }: { baslik: string; onKapat: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onKapat()
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onKapat])
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-6" onClick={onKapat}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={baslik}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl"
      >
        <h2 className="text-lg font-bold text-slate-900">{baslik}</h2>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  )
}

const girdi =
  'block w-full rounded-lg border border-slate-300 px-3 py-2 text-[15px] text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15'
const etiketCls = 'mb-1 block text-sm font-semibold text-slate-700'

function SinavModal({
  baslangic,
  subeler,
  onKapat,
  onKaydedildi,
}: {
  baslangic: { mod: 'yeni'; sube: string } | { mod: 'duzenle'; sinav: YonetimSinav }
  subeler: SubeOzet[]
  onKapat: () => void
  onKaydedildi: (mesaj: string) => void
}) {
  const duzenle = baslangic.mod === 'duzenle' ? baslangic.sinav : null
  const [kurumSube, setKurumSube] = useState(duzenle?.kurumSube ?? (baslangic.mod === 'yeni' ? baslangic.sube : 'Rize'))
  const [ad, setAd] = useState(duzenle?.ad ?? 'Bursluluk Sınavı')
  const [tarih, setTarih] = useState(duzenle?.tarih ?? '')
  const [saat, setSaat] = useState(duzenle?.saat ?? '10:00')
  const [yer, setYer] = useState(duzenle?.yer ?? '')
  const [siniflar, setSiniflar] = useState<string[]>(duzenle?.siniflar ?? [])
  const [aktif, setAktif] = useState(duzenle?.aktif ?? true)
  const [hata, setHata] = useState<string | null>(null)
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const subeSiniflari = subeler.find((s) => s.kurumSube === kurumSube)?.siniflar ?? []

  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    setHata(null)
    setKaydediliyor(true)
    try {
      const govde = { ad, tarih, saat, yer, siniflar, ...(duzenle?.arsivde ? {} : { aktif }) }
      if (duzenle) {
        await istek(`/api/yonetim/sinavlar/${duzenle.id}`, { method: 'PATCH', body: JSON.stringify(govde) })
        onKaydedildi('Sınav güncellendi')
      } else {
        await istek('/api/yonetim/sinavlar', { method: 'POST', body: JSON.stringify({ ...govde, kurumSube }) })
        onKaydedildi(`${kurumSube} için sınav oluşturuldu`)
      }
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setKaydediliyor(false)
    }
  }

  return (
    <Modal baslik={duzenle ? 'Sınavı düzenle' : 'Yeni sınav'} onKapat={onKapat}>
      <form onSubmit={kaydet} className="space-y-4">
        <div>
          <span className={etiketCls}>Şube</span>
          <div className="flex gap-2">
            {SUBE_ADLARI.map((s) => (
              <button
                key={s}
                type="button"
                disabled={!!duzenle}
                onClick={() => {
                  setKurumSube(s)
                  setSiniflar([])
                }}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed ${
                  kurumSube === s
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-300 text-slate-700 hover:border-brand-400 disabled:opacity-50'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="sinav-ad" className={etiketCls}>
            Sınav adı
          </label>
          <input id="sinav-ad" required value={ad} onChange={(e) => setAd(e.target.value)} className={girdi} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sinav-tarih" className={etiketCls}>
              Tarih
            </label>
            <input id="sinav-tarih" type="date" required value={tarih} onChange={(e) => setTarih(e.target.value)} className={girdi} />
          </div>
          <div>
            <label htmlFor="sinav-saat" className={etiketCls}>
              Saat
            </label>
            <input id="sinav-saat" type="time" required value={saat} onChange={(e) => setSaat(e.target.value)} className={girdi} />
          </div>
        </div>
        <div>
          <label htmlFor="sinav-yer" className={etiketCls}>
            Sınav yeri <span className="font-normal text-slate-400">(isteğe bağlı)</span>
          </label>
          <input
            id="sinav-yer"
            value={yer}
            onChange={(e) => setYer(e.target.value)}
            placeholder={`Örn. Karbon Kurs Plus ${kurumSube} Şubesi`}
            className={girdi}
          />
        </div>
        <div>
          <span className={etiketCls}>Başvurabilecek sınıflar</span>
          <p className="mb-2 text-xs text-slate-500">Hiçbiri seçilmezse tüm sınıflar başvurabilir.</p>
          <div className="flex flex-wrap gap-1.5">
            {subeSiniflari.map((s) => {
              const secili = siniflar.includes(s)
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={secili}
                  onClick={() => setSiniflar((l) => (secili ? l.filter((x) => x !== s) : [...l, s]))}
                  className={`rounded-lg border px-2.5 py-1.5 text-sm font-medium transition ${
                    secili ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-300 text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {s}
                </button>
              )
            })}
          </div>
        </div>
        {!duzenle?.arsivde && (
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Başvuruya açık (formda görünsün)
          </label>
        )}
        {hata && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 ring-1 ring-rose-200">{hata}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onKapat} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={kaydediliyor}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {kaydediliyor ? 'Kaydediliyor…' : 'Kaydet'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function OturumListesi({
  sinav,
  mesgul,
  onEkle,
  onDuzenle,
  onAktif,
  onSil,
}: {
  sinav: YonetimSinav
  mesgul: string | null
  onEkle: () => void
  onDuzenle: (o: YonetimOturum) => void
  onAktif: (o: YonetimOturum) => void
  onSil: (o: YonetimOturum) => void
}) {
  const aktifSayisi = sinav.oturumlar.filter((o) => o.aktif).length
  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-800">Oturumlar</h4>
          <p className="text-xs text-slate-500">
            {sinav.oturumlar.length === 0
              ? 'Oturum yok: veli oturum seçmez, sınav yukarıdaki gün ve saatte yapılır.'
              : aktifSayisi === 0
                ? 'Açık oturum yok: veli oturum seçmez. Formda seçtirmek için en az bir oturumu açın.'
                : `Veli formda ${aktifSayisi} açık oturumdan birini seçer.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onEkle}
          className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-100"
        >
          + Oturum ekle
        </button>
      </div>
      {sinav.oturumlar.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
          {sinav.oturumlar.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
              <div className={`min-w-0 text-sm ${o.aktif ? '' : 'opacity-60'}`}>
                <span className="font-semibold text-slate-900">{o.ad}</span>
                <span className="text-slate-600">
                  {' '}
                  · {tarihEtiketi(o.tarih)} · <span className="font-semibold">{o.saat}</span>
                </span>
                <span className="ml-2 text-xs text-slate-500">{o.basvuruSayisi} başvuru</span>
              </div>
              <div className="flex items-center gap-3">
                <Anahtar
                  acik={o.aktif}
                  mesgul={mesgul === `oturum-${o.id}`}
                  etiket={`${o.ad} formda seçilebilir`}
                  yazi={o.aktif ? 'Formda açık' : 'Kapalı'}
                  onClick={() => onAktif(o)}
                />
                <div className="flex gap-1.5 text-sm">
                  <button
                    type="button"
                    onClick={() => onDuzenle(o)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Düzenle
                  </button>
                  {o.basvuruSayisi === 0 && (
                    <button
                      type="button"
                      onClick={() => onSil(o)}
                      className="rounded-lg border border-rose-200 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50"
                    >
                      Sil
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function OturumModal({
  baslangic,
  onKapat,
  onKaydedildi,
}: {
  baslangic: { mod: 'yeni'; sinav: YonetimSinav } | { mod: 'duzenle'; sinav: YonetimSinav; oturum: YonetimOturum }
  onKapat: () => void
  onKaydedildi: (mesaj: string) => void
}) {
  const { sinav } = baslangic
  const duzenle = baslangic.mod === 'duzenle' ? baslangic.oturum : null
  const [ad, setAd] = useState(duzenle?.ad ?? `${sinav.oturumlar.length + 1}. Oturum`)
  const [tarih, setTarih] = useState(duzenle?.tarih ?? sinav.tarih)
  const [saat, setSaat] = useState(duzenle?.saat ?? sinav.saat)
  const [aktif, setAktif] = useState(duzenle?.aktif ?? true)
  const [hata, setHata] = useState<string | null>(null)
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    setHata(null)
    setKaydediliyor(true)
    try {
      const govde = JSON.stringify({ ad, tarih, saat, aktif })
      if (duzenle) {
        await istek(`/api/yonetim/oturumlar/${duzenle.id}`, { method: 'PATCH', body: govde })
        onKaydedildi('Oturum güncellendi')
      } else {
        await istek(`/api/yonetim/sinavlar/${sinav.id}/oturumlar`, { method: 'POST', body: govde })
        onKaydedildi(`"${sinav.ad}" sınavına oturum eklendi`)
      }
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setKaydediliyor(false)
    }
  }

  return (
    <Modal baslik={duzenle ? 'Oturumu düzenle' : 'Yeni oturum'} onKapat={onKapat}>
      <p className="-mt-3 mb-4 text-sm text-slate-500">
        {sinav.kurumSube} · {sinav.ad}
      </p>
      <form onSubmit={kaydet} className="space-y-4">
        <div>
          <label htmlFor="oturum-ad" className={etiketCls}>
            Oturum adı
          </label>
          <input id="oturum-ad" required value={ad} onChange={(e) => setAd(e.target.value)} className={girdi} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="oturum-tarih" className={etiketCls}>
              Gün
            </label>
            <input id="oturum-tarih" type="date" required value={tarih} onChange={(e) => setTarih(e.target.value)} className={girdi} />
          </div>
          <div>
            <label htmlFor="oturum-saat" className={etiketCls}>
              Saat
            </label>
            <input id="oturum-saat" type="time" required value={saat} onChange={(e) => setSaat(e.target.value)} className={girdi} />
          </div>
        </div>
        <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} className="h-4 w-4 accent-brand-600" />
          Formda seçilebilsin
        </label>
        {duzenle && duzenle.basvuruSayisi > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
            Bu oturumu {duzenle.basvuruSayisi} öğrenci seçti. Değişiklik onların kayıtlarındaki oturum bilgisini de günceller.
          </p>
        )}
        {hata && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 ring-1 ring-rose-200">{hata}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onKapat} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={kaydediliyor}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {kaydediliyor ? 'Kaydediliyor…' : 'Kaydet'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function YoneticiModal({ onKapat, onKaydedildi }: { onKapat: () => void; onKaydedildi: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rol, setRol] = useState<'SUBE_ADMIN' | 'SUPER_ADMIN'>('SUBE_ADMIN')
  const [kurumSube, setKurumSube] = useState<string>('Rize')
  const [hata, setHata] = useState<string | null>(null)
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    setHata(null)
    setKaydediliyor(true)
    try {
      await istek('/api/yonetim/adminler', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, rol, kurumSube: rol === 'SUBE_ADMIN' ? kurumSube : null }),
      })
      onKaydedildi()
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setKaydediliyor(false)
    }
  }

  return (
    <Modal baslik="Yeni yönetici" onKapat={onKapat}>
      <form onSubmit={kaydet} className="space-y-4">
        <div>
          <label htmlFor="y-ad" className={etiketCls}>
            Ad soyad
          </label>
          <input id="y-ad" required value={name} onChange={(e) => setName(e.target.value)} className={girdi} />
        </div>
        <div>
          <label htmlFor="y-email" className={etiketCls}>
            E-posta
          </label>
          <input id="y-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={girdi} />
        </div>
        <div>
          <label htmlFor="y-sifre" className={etiketCls}>
            Şifre
          </label>
          <input
            id="y-sifre"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={girdi}
          />
          <p className="mt-1 text-xs text-slate-500">En az 8 karakter</p>
        </div>
        <div>
          <span className={etiketCls}>Yetki</span>
          <div className="grid gap-2 sm:grid-cols-3">
            {[...SUBE_ADLARI.map((s) => ({ rol: 'SUBE_ADMIN' as const, sube: s, ad: `${s} şube admini` })), { rol: 'SUPER_ADMIN' as const, sube: '', ad: 'Süper admin' }].map(
              (o) => {
                const secili = rol === o.rol && (o.rol === 'SUPER_ADMIN' || kurumSube === o.sube)
                return (
                  <button
                    key={o.ad}
                    type="button"
                    onClick={() => {
                      setRol(o.rol)
                      if (o.sube) setKurumSube(o.sube)
                    }}
                    className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                      secili ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 text-slate-700 hover:border-brand-400'
                    }`}
                  >
                    {o.ad}
                  </button>
                )
              }
            )}
          </div>
          {rol === 'SUPER_ADMIN' && (
            <p className="mt-2 text-xs text-amber-700">Süper admin tüm şubeleri görür; sınav, form ve yönetici ayarlarını değiştirebilir.</p>
          )}
        </div>
        {hata && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 ring-1 ring-rose-200">{hata}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onKapat} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Vazgeç
          </button>
          <button
            type="submit"
            disabled={kaydediliyor}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {kaydediliyor ? 'Kaydediliyor…' : 'Oluştur'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
