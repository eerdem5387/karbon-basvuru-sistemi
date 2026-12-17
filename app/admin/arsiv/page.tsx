'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { BasvuruListesi } from '@/components/admin/BasvuruListesi'
import { ArsivSekmeleri, SinavKarsilastirma } from '@/components/admin/SinavKarsilastirma'

/** Arşiv: varsayılan olarak sınav karşılaştırması; ?gorunum=liste ile elle arşive alınan başvurular */
function Arsiv() {
  const liste = useSearchParams().get('gorunum') === 'liste'
  return liste ? <BasvuruListesi tur="arsiv" ust={<ArsivSekmeleri aktif="liste" />} /> : <SinavKarsilastirma />
}

export default function Sayfa() {
  return (
    <Suspense>
      <Arsiv />
    </Suspense>
  )
}
