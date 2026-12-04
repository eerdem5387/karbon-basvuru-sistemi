'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { SUBE_ADLARI, tarihEtiketi } from '@/lib/subeler/tanim'
import { AdminShell } from '@/components/admin/AdminShell'
import { Ikon, usePanel } from '@/components/admin/ui'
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

export default function Sayfa() {
  return (
    <Suspense>
      <AdminShell
        baslik="Sınav ve form yönetimi"
        aciklama="Başvuru formlarını açıp kapatın; sınavları, oturumları ve yöneticileri yönetin"
        yalnizSuper
      >
        <YonetimSayfasi />
      </AdminShell>
    </Suspense>
  )
}

function YonetimSayfasi() {
  const { data: session, status } = useSession()
  const isSuper = session?.user?.rol === 'SUPER_ADMIN'

  const [sekme, setSekme] = useState<Sekme>('formlar')
  const [subeler, setSubeler] = useState<SubeOzet[]>([])
  const [sinavlar, setSinavlar] = useState<YonetimSinav[]>([])
  const [yoneticiler, setYoneticiler] = useState<Yonetici[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [mesgul, setMesgul] = useState<string | null>(null)
  const [sifreModal, setSifreModal] = useState<Yonetici | null>(null)
  const { bildir: toast, onayla } = usePanel()

  const bildir = useCallback(
    (tur: 'ok' | 'hata', metin: string) => toast(metin, tur === 'ok' ? 'basari' : 'hata'),
    [toast]
  )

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
    if (status === 'authenticated' && isSuper) yenile()
  }, [status, isSuper, yenile])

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
    const ok = await onayla({
      baslik: 'Sınav silinsin mi?',
      mesaj: `"${s.ad}" (${s.kurumSube}) sınavı ve oturumları kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      onayEtiketi: 'Sınavı sil',
      tehlikeli: true,
    })
    if (!ok) return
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
    const ok = await onayla({
      baslik: 'Oturum silinsin mi?',
      mesaj: `"${o.ad}" (${tarihEtiketi(o.tarih)} ${o.saat}) oturumu silinecek.`,
      onayEtiketi: 'Oturumu sil',
      tehlikeli: true,
    })
    if (!ok) return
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
    const ok = await onayla({
      baslik: 'Yönetici silinsin mi?',
      mesaj: `${y.name} (${y.email}) artık panele giriş yapamayacak.`,
      onayEtiketi: 'Yöneticiyi sil',
      tehlikeli: true,
    })
    if (!ok) return
    try {
      await istek(`/api/yonetim/adminler/${y.id}`, { method: 'DELETE' })
      bildir('ok', 'Yönetici silindi')
      await yenile()
    } catch (e) {
      bildir('hata', e instanceof Error ? e.message : 'Silinemedi')
    }
  }

  const sifreSifirla = (y: Yonetici) => setSifreModal(y)

  // --- Modallar ----------------------------------------------------------------
  const [sinavModal, setSinavModal] = useState<{ mod: 'yeni'; sube: string } | { mod: 'duzenle'; sinav: YonetimSinav } | null>(null)
  const [yoneticiModal, setYoneticiModal] = useState(false)
  const [sinavSubeFiltre, setSinavSubeFiltre] = useState<string>('Tümü')

  const gosterilenSinavlar = useMemo(
    () => sinavlar.filter((s) => sinavSubeFiltre === 'Tümü' || s.kurumSube === sinavSubeFiltre),
    [sinavlar, sinavSubeFiltre]
  )

  if (status !== 'authenticated' || !isSuper || yukleniyor) {
    return (
      <div className="flex justify-center py-24">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600" />
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6 border-b border-slate-200">
        <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Yönetim sekmeleri">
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
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
                sekme === id ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {ad}
            </button>
          ))}
        </nav>
      </div>

      <div>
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
                  <Link
                    href={`/admin/dashboard?sube=${s.kurumSube}`}
                    className="rounded-lg border border-slate-300 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Başvuruları gör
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
                          {s.tarihMetni ? (
                            <span className="font-semibold">{s.tarihMetni}</span>
                          ) : (
                            <>
                              {tarihEtiketi(s.tarih)} · <span className="font-semibold">{s.saat}</span>
                            </>
                          )}
                          {s.oturumlar.length > 0 && <span> · {s.oturumlar.length} oturum</span>}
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
                      onDuzenle={() => setSinavModal({ mod: 'duzenle', sinav: s })}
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
      </div>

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
      {sifreModal && (
        <SifreModal
          yonetici={sifreModal}
          onKapat={() => setSifreModal(null)}
          onKaydedildi={() => {
            setSifreModal(null)
            bildir('ok', 'Şifre güncellendi')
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

function Modal({
  baslik,
  onKapat,
  genis,
  children,
}: {
  baslik: string
  onKapat: () => void
  genis?: boolean
  children: React.ReactNode
}) {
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
        className={`max-h-[92dvh] w-full ${genis ? 'max-w-3xl' : 'max-w-lg'} overflow-y-auto rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl`}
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

type OturumTaslak = {
  /** Mevcut oturumun id'si; yeni satırda yok */
  id?: string
  /** React anahtarı */
  anahtar: string
  ad: string
  tarih: string
  saat: string
  siniflar: string[]
  aktif: boolean
  basvuruSayisi: number
}

let taslakSayac = 0
const yeniAnahtar = () => `yeni-${++taslakSayac}`

function SinifSecici({
  secenekler,
  secili,
  onChange,
  kucuk,
}: {
  secenekler: readonly string[]
  secili: string[]
  onChange: (l: string[]) => void
  kucuk?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {secenekler.map((s) => {
        const acik = secili.includes(s)
        return (
          <button
            key={s}
            type="button"
            aria-pressed={acik}
            onClick={() => onChange(acik ? secili.filter((x) => x !== s) : [...secili, s])}
            className={`rounded-lg border font-medium transition ${kucuk ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-sm'} ${
              acik ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
            }`}
          >
            {s}
          </button>
        )
      })}
    </div>
  )
}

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
  const [tarihMetni, setTarihMetni] = useState(duzenle?.tarihMetni ?? '')
  const [yer, setYer] = useState(duzenle?.yer ?? '')
  const [siniflar, setSiniflar] = useState<string[]>(duzenle?.siniflar ?? [])
  const [aktif, setAktif] = useState(duzenle?.aktif ?? true)
  const [oturumlar, setOturumlar] = useState<OturumTaslak[]>(() =>
    duzenle && duzenle.oturumlar.length > 0
      ? duzenle.oturumlar.map((o) => ({ ...o, anahtar: o.id }))
      : [
          {
            anahtar: yeniAnahtar(),
            ad: '1. Oturum',
            // Oturumu olmayan eski sınav düzenlenirken kendi günü/saati ilk oturum olarak gelir
            tarih: duzenle?.tarih ?? '',
            saat: duzenle?.saat ?? '10:00',
            siniflar: [],
            aktif: true,
            basvuruSayisi: 0,
          },
        ]
  )
  const [hata, setHata] = useState<string | null>(null)
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const subeSiniflari = subeler.find((s) => s.kurumSube === kurumSube)?.siniflar ?? []
  /** Oturumlarda seçilebilecek sınıflar: sınavın sınıfları, sınavda seçim yoksa şubenin tüm sınıfları */
  const oturumSinifSecenekleri = siniflar.length ? subeSiniflari.filter((s) => siniflar.includes(s)) : subeSiniflari

  const sinavSiniflariniDegistir = (l: string[]) => {
    setSiniflar(l)
    // Sınavdan çıkarılan sınıflar oturumlardan da çıkar
    if (l.length) setOturumlar((os) => os.map((o) => ({ ...o, siniflar: o.siniflar.filter((s) => l.includes(s)) })))
  }

  const oturumGuncelle = (anahtar: string, d: Partial<OturumTaslak>) =>
    setOturumlar((os) => os.map((o) => (o.anahtar === anahtar ? { ...o, ...d } : o)))

  const oturumEkle = () =>
    setOturumlar((os) => {
      const son = os[os.length - 1]
      return [
        ...os,
        {
          anahtar: yeniAnahtar(),
          ad: `${os.length + 1}. Oturum`,
          tarih: son?.tarih ?? '',
          saat: '',
          siniflar: [],
          aktif: true,
          basvuruSayisi: 0,
        },
      ]
    })

  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    setHata(null)
    if (oturumlar.length === 0) {
      setHata('En az bir oturum ekleyiniz')
      return
    }
    setKaydediliyor(true)
    try {
      const govde = {
        ad,
        tarihMetni,
        yer,
        siniflar,
        ...(duzenle?.arsivde ? {} : { aktif }),
        oturumlar: oturumlar.map((o) => ({
          ...(o.id ? { id: o.id } : {}),
          ad: o.ad,
          tarih: o.tarih,
          saat: o.saat,
          siniflar: o.siniflar,
          aktif: o.aktif,
        })),
      }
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
    <Modal baslik={duzenle ? 'Sınavı düzenle' : 'Yeni sınav'} onKapat={onKapat} genis>
      <form onSubmit={kaydet} className="space-y-5">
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
                  setOturumlar((os) => os.map((o) => ({ ...o, siniflar: [] })))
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sinav-ad" className={etiketCls}>
              Sınav adı
            </label>
            <input id="sinav-ad" required value={ad} onChange={(e) => setAd(e.target.value)} className={girdi} />
          </div>
          <div>
            <label htmlFor="sinav-tarih-metni" className={etiketCls}>
              Genel sınav tarihi
            </label>
            <input
              id="sinav-tarih-metni"
              value={tarihMetni}
              onChange={(e) => setTarihMetni(e.target.value)}
              placeholder="Örn. 8-9-10 Ocak 2027"
              className={girdi}
            />
            <p className="mt-1 text-xs text-slate-500">Ana sayfada ve formda bu yazı görünür.</p>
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
          <span className={etiketCls}>Sınava başvurabilecek sınıflar</span>
          <p className="mb-2 text-xs text-slate-500">Hiçbiri seçilmezse şubenin tüm sınıfları başvurabilir.</p>
          <SinifSecici secenekler={subeSiniflari} secili={siniflar} onChange={sinavSiniflariniDegistir} />
        </div>

        {/* ---- Oturumlar ---- */}
        <section className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 sm:p-5" aria-labelledby="oturumlar-baslik">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 id="oturumlar-baslik" className="text-sm font-bold text-slate-900">
                Oturumlar
              </h3>
              <p className="text-xs text-slate-500">
                Her oturumun günü, saati ve başvurabilecek sınıfları ayrıdır. Sınıf seçmezseniz sınavın tüm sınıfları
                başvurabilir.
              </p>
            </div>
          </div>

          <ol className="mt-4 space-y-3">
            {oturumlar.map((o, i) => (
              <li key={o.anahtar} className="rounded-xl bg-white p-3 ring-1 ring-slate-200 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <div className="flex items-center gap-3">
                    {o.basvuruSayisi > 0 && (
                      <span className="text-xs font-medium text-slate-500">{o.basvuruSayisi} başvuru</span>
                    )}
                    <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      <input
                        type="checkbox"
                        checked={o.aktif}
                        onChange={(e) => oturumGuncelle(o.anahtar, { aktif: e.target.checked })}
                        className="h-3.5 w-3.5 accent-brand-600"
                      />
                      Formda açık
                    </label>
                    <button
                      type="button"
                      disabled={o.basvuruSayisi > 0 || oturumlar.length === 1}
                      title={
                        o.basvuruSayisi > 0
                          ? 'Bu oturumu seçen öğrenciler var; silmek yerine kapatın'
                          : oturumlar.length === 1
                            ? 'Sınavın en az bir oturumu olmalı'
                            : 'Oturumu kaldır'
                      }
                      onClick={() => setOturumlar((os) => os.filter((x) => x.anahtar !== o.anahtar))}
                      className="rounded-md px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                    >
                      Kaldır
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-[1.2fr_1fr_0.8fr]">
                  <div>
                    <label htmlFor={`o-ad-${o.anahtar}`} className="mb-1 block text-xs font-semibold text-slate-600">
                      Oturum adı
                    </label>
                    <input
                      id={`o-ad-${o.anahtar}`}
                      required
                      value={o.ad}
                      onChange={(e) => oturumGuncelle(o.anahtar, { ad: e.target.value })}
                      className={girdi}
                    />
                  </div>
                  <div>
                    <label htmlFor={`o-tarih-${o.anahtar}`} className="mb-1 block text-xs font-semibold text-slate-600">
                      Gün
                    </label>
                    <input
                      id={`o-tarih-${o.anahtar}`}
                      type="date"
                      required
                      value={o.tarih}
                      onChange={(e) => oturumGuncelle(o.anahtar, { tarih: e.target.value })}
                      className={girdi}
                    />
                  </div>
                  <div>
                    <label htmlFor={`o-saat-${o.anahtar}`} className="mb-1 block text-xs font-semibold text-slate-600">
                      Saat
                    </label>
                    <input
                      id={`o-saat-${o.anahtar}`}
                      type="time"
                      required
                      value={o.saat}
                      onChange={(e) => oturumGuncelle(o.anahtar, { saat: e.target.value })}
                      className={girdi}
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Bu oturuma başvurabilecek sınıflar{' '}
                    <span className="font-normal text-slate-400">
                      {o.siniflar.length === 0 ? '(seçilmedi: sınavın tüm sınıfları)' : ''}
                    </span>
                  </span>
                  <SinifSecici
                    kucuk
                    secenekler={oturumSinifSecenekleri}
                    secili={o.siniflar}
                    onChange={(l) => oturumGuncelle(o.anahtar, { siniflar: l })}
                  />
                </div>
              </li>
            ))}
          </ol>

          <button
            type="button"
            onClick={oturumEkle}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-brand-300 py-2.5 text-sm font-semibold text-brand-700 transition hover:border-brand-500 hover:bg-brand-50"
          >
            + Oturum ekle
          </button>
        </section>

        {!duzenle?.arsivde && (
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Sınav başvuruya açık (formda görünsün)
          </label>
        )}
        {hata && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 ring-1 ring-rose-200">{hata}</p>}
        <div className="sticky -bottom-6 -mx-6 -mb-6 flex justify-end gap-2 border-t border-slate-100 bg-white px-6 py-4">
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
  onDuzenle,
  onAktif,
  onSil,
}: {
  sinav: YonetimSinav
  mesgul: string | null
  onDuzenle: () => void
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
                ? 'Açık oturum yok: bu sınav formda seçilemez. En az bir oturumu açın.'
                : `Veli, öğrencinin sınıfına açık ${aktifSayisi} oturum arasından seçer.`}
          </p>
        </div>
        <button
          type="button"
          onClick={onDuzenle}
          className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-100"
        >
          Oturumları düzenle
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
                <span className="mt-0.5 block text-xs text-slate-500">
                  {o.siniflar.length ? o.siniflar.join(', ') : 'Sınavın tüm sınıfları'} · {o.basvuruSayisi} başvuru
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Anahtar
                  acik={o.aktif}
                  mesgul={mesgul === `oturum-${o.id}`}
                  etiket={`${o.ad} formda seçilebilir`}
                  yazi={o.aktif ? 'Formda açık' : 'Kapalı'}
                  onClick={() => onAktif(o)}
                />
                {o.basvuruSayisi === 0 && sinav.oturumlar.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onSil(o)}
                    className="rounded-lg border border-rose-200 px-2.5 py-1 text-sm font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Sil
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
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

function SifreModal({
  yonetici,
  onKapat,
  onKaydedildi,
}: {
  yonetici: Yonetici
  onKapat: () => void
  onKaydedildi: () => void
}) {
  const [sifre, setSifre] = useState('')
  const [goster, setGoster] = useState(false)
  const [hata, setHata] = useState('')
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sifre.length < 8) return setHata('Şifre en az 8 karakter olmalıdır')
    setKaydediliyor(true)
    setHata('')
    try {
      await istek(`/api/yonetim/adminler/${yonetici.id}`, { method: 'PATCH', body: JSON.stringify({ password: sifre }) })
      onKaydedildi()
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Şifre güncellenemedi')
    } finally {
      setKaydediliyor(false)
    }
  }

  return (
    <Modal baslik="Şifre sıfırla" onKapat={onKapat}>
      <form onSubmit={kaydet} className="space-y-4">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{yonetici.name}</span> ({yonetici.email}) için yeni şifre belirleyin.
        </p>
        <div>
          <label htmlFor="yeni-sifre" className={etiketCls}>
            Yeni şifre
          </label>
          <div className="relative">
            <input
              id="yeni-sifre"
              type={goster ? 'text' : 'password'}
              value={sifre}
              onChange={(e) => setSifre(e.target.value)}
              autoComplete="new-password"
              autoFocus
              className={`${girdi} pr-11`}
            />
            <button
              type="button"
              onClick={() => setGoster((g) => !g)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-slate-700"
              aria-label={goster ? 'Şifreyi gizle' : 'Şifreyi göster'}
            >
              <Ikon ad={goster ? 'gozKapali' : 'goz'} className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">En az 8 karakter</p>
        </div>
        {hata && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{hata}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onKapat} className="btn-ikincil">
            Vazgeç
          </button>
          <button type="submit" disabled={kaydediliyor} className="btn-birincil">
            {kaydediliyor ? 'Kaydediliyor…' : 'Şifreyi güncelle'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
