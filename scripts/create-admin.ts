/**
 * Yönetici oluşturur ya da (aynı e-posta varsa) şifresini/rolünü günceller.
 *
 * İlk süper admin:
 *   ADMIN_EMAIL="..." ADMIN_NAME="..." ADMIN_PASSWORD="..." ADMIN_ROL="SUPER_ADMIN" npx tsx scripts/create-admin.ts
 *
 * Şube admini (sonrakileri süper admin panelinden de ekleyebilirsiniz):
 *   ADMIN_EMAIL="..." ADMIN_NAME="..." ADMIN_PASSWORD="..." ADMIN_KURUM_SUBE="Trabzon" npx tsx scripts/create-admin.ts
 */
import { config } from 'dotenv'
import bcrypt from 'bcryptjs'
import { prisma } from '../lib/prisma'

// Önce .env.local, sonra .env
config({ path: '.env.local' })
config()

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  const name = process.env.ADMIN_NAME?.trim() || 'Yönetici'
  const rol = process.env.ADMIN_ROL === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'SUBE_ADMIN'
  const kurumSube = rol === 'SUPER_ADMIN' ? null : process.env.ADMIN_KURUM_SUBE

  if (!email || !password) {
    console.error('❌ ADMIN_EMAIL ve ADMIN_PASSWORD zorunludur.')
    process.exit(1)
  }
  if (password.length < 8) {
    console.error('❌ Şifre en az 8 karakter olmalıdır.')
    process.exit(1)
  }
  if (rol === 'SUBE_ADMIN' && kurumSube !== 'Rize' && kurumSube !== 'Trabzon') {
    console.error('❌ Şube admini için ADMIN_KURUM_SUBE "Rize" veya "Trabzon" olmalıdır (süper admin için ADMIN_ROL="SUPER_ADMIN").')
    process.exit(1)
  }

  const hashedPassword = await bcrypt.hash(password, 12)
  const admin = await prisma.admin.upsert({
    where: { email },
    create: { email, password: hashedPassword, name, rol, kurumSube },
    update: { password: hashedPassword, name, rol, kurumSube },
  })

  console.log('✅ Yönetici kaydedildi')
  console.log('📧 E-posta:', admin.email)
  console.log('👤 İsim:', admin.name)
  console.log('🔐 Yetki:', admin.rol === 'SUPER_ADMIN' ? 'Süper admin' : `${admin.kurumSube} şube admini`)
}

main()
  .catch((e) => {
    console.error('❌ Hata:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
