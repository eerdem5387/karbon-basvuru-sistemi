'use client'

import { useState } from 'react'
import { getSession, signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { Ikon, Yukleniyor } from '@/components/admin/ui'

export default function AdminLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sifreGoster, setSifreGoster] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      const result = await signIn('credentials', {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      })

      if (result?.error) {
        setError('E-posta adresi veya şifre hatalı. Lütfen kontrol edip tekrar deneyin.')
        return
      }

      const oturum = await getSession()
      router.push(oturum?.user?.rol === 'SUPER_ADMIN' ? '/admin/yonetim' : '/admin/dashboard')
      router.refresh()
    } catch (error) {
      console.error('Login error:', error)
      setError('Giriş yapılırken bir hata oluştu. Lütfen biraz sonra tekrar deneyin.')
    } finally {
      setIsLoading(false)
    }
  }

  const capsKontrol = (e: React.KeyboardEvent) => setCapsLock(e.getModifierState?.('CapsLock') ?? false)

  return (
    <div className="flex min-h-screen bg-white">
      {/* Marka paneli */}
      <div className="relative hidden w-[44%] overflow-hidden bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 lg:block">
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-brand-400/10 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-12 w-12 rounded-full bg-white p-0.5" />
            <p className="text-lg font-bold text-white">Karbon Kurs Plus</p>
          </div>
          <div>
            <h2 className="text-4xl leading-tight font-bold tracking-tight text-white">
              Başvuruları tek yerden,
              <br />
              kolayca yönetin.
            </h2>
            <ul className="mt-8 space-y-3 text-brand-100">
              {[
                'Başvuruları arayın, filtreleyin, Excel’e aktarın',
                'Sınav ve oturum bazında anlık sayılar',
                'Velilere tek dokunuşla ulaşın',
              ].map((m) => (
                <li key={m} className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10">
                    <Ikon ad="tamam" className="h-3.5 w-3.5" />
                  </span>
                  {m}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-brand-200/70">Rize · Trabzon</p>
        </div>
      </div>

      {/* Form */}
      <div className="flex flex-1 flex-col items-center justify-center bg-slate-50 px-5 py-10 lg:bg-white">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-sm"
        >
          <div className="mb-8 flex flex-col items-center text-center lg:items-start lg:text-left">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Karbon Kurs Plus" className="mb-5 h-16 w-16 rounded-full lg:hidden" />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Yönetim paneline giriş</h1>
            <p className="mt-1.5 text-sm text-slate-500">Şube veya süper admin hesabınızla giriş yapın.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 lg:p-0 lg:shadow-none lg:ring-0" noValidate>
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                  role="alert"
                >
                  <div className="flex gap-2.5 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200">
                    <Ikon ad="uyari" className="h-5 w-5 shrink-0 text-rose-500" />
                    <p>{error}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                E-posta adresi
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="field-control"
                placeholder="ornek@karbonkurs.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Şifre
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={sifreGoster ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={capsKontrol}
                  onKeyDown={capsKontrol}
                  required
                  className="field-control pr-12"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setSifreGoster((g) => !g)}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 hover:text-slate-700"
                  aria-label={sifreGoster ? 'Şifreyi gizle' : 'Şifreyi göster'}
                >
                  <Ikon ad={sifreGoster ? 'gozKapali' : 'goz'} className="h-5 w-5" />
                </button>
              </div>
              {capsLock && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                  <Ikon ad="uyari" className="h-4 w-4" /> Büyük harf kilidi (Caps Lock) açık
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading || !email || !password}
              className="btn-birincil h-12 w-full text-base"
            >
              {isLoading ? (
                <>
                  <Yukleniyor className="h-5 w-5" /> Giriş yapılıyor…
                </>
              ) : (
                'Giriş yap'
              )}
            </button>

            <p className="flex items-start gap-2 text-xs text-slate-500">
              <Ikon ad="kilit" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              Bu alan yalnızca yetkili personel içindir. Şifrenizi unuttuysanız süper admin ile iletişime geçin.
            </p>
          </form>

          <div className="mt-8 text-center lg:text-left">
            <Link href="/" className="text-sm font-medium text-slate-500 hover:text-brand-700">
              ← Ana sayfaya dön
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
