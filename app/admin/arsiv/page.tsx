'use client'

import { Suspense } from 'react'
import { BasvuruListesi } from '@/components/admin/BasvuruListesi'

export default function Sayfa() {
  return (
    <Suspense>
      <BasvuruListesi tur="arsiv" />
    </Suspense>
  )
}
