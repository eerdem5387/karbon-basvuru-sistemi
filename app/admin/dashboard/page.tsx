'use client'

import { Suspense } from 'react'
import { BasvuruListesi } from '@/components/admin/BasvuruListesi'
import { KarsilastirmaOzeti } from '@/components/admin/SinavKarsilastirma'

export default function Sayfa() {
  return (
    <Suspense>
      <BasvuruListesi tur="ana" ozetSonrasi={<KarsilastirmaOzeti />} />
    </Suspense>
  )
}
