'use client'

import { Suspense } from 'react'
import { BasvuruAnalizi } from '@/components/admin/BasvuruAnalizi'

export default function Sayfa() {
  return (
    <Suspense>
      <BasvuruAnalizi />
    </Suspense>
  )
}
