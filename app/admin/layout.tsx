import type { Metadata } from 'next'
import { PanelSaglayici } from '@/components/admin/ui'

export const metadata: Metadata = {
  title: 'Yönetim Paneli - Karbon Kurs Plus',
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <PanelSaglayici>{children}</PanelSaglayici>
}
