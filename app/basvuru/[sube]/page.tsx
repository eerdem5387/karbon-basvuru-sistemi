import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import BasvuruFormu from '@/components/basvuru/BasvuruFormu'
import type { FormYapilandirma } from '@/lib/basvuru-form'
import { subeDurumu } from '@/lib/sube-durum'
import { subeVerisi } from '@/lib/subeler'
import { basvurulabilirSiniflar, type SubeKod } from '@/lib/subeler/tanim'

// Form açık/kapalı durumu ve sınavlar süper admin panelinden anlık değişir
export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ sube: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const veri = subeVerisi((await params).sube)
  if (!veri) return {}
  return { title: `Bursluluk Sınavı Başvurusu - Karbon Kurs Plus ${veri.ad} Şubesi` }
}

export default async function SubeBasvuruSayfasi({ params }: Props) {
  const veri = subeVerisi((await params).sube)
  if (!veri) notFound()

  const durum = await subeDurumu(veri.kod as SubeKod)

  if (!durum.basvuruAcik) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f7f8] px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xl shadow-slate-900/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Karbon Kurs Plus" className="mx-auto h-16 w-16 rounded-full" />
          <h1 className="mt-5 text-xl font-bold text-slate-900">{veri.ad} şubesi başvuruları kapalı</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Şu anda bu şube için bursluluk sınavı başvurusu alınmamaktadır. Yeni sınav tarihleri açıklandığında
            başvurular yeniden başlayacaktır.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 text-[15px] font-semibold text-white transition hover:bg-brand-700"
          >
            Ana sayfaya dön
          </Link>
        </div>
      </div>
    )
  }

  const yap: FormYapilandirma = {
    ...veri,
    siniflar: basvurulabilirSiniflar(veri.siniflar, durum.sinavlar),
    sinavlar: durum.sinavlar,
  }
  return <BasvuruFormu yap={yap} />
}
