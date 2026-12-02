import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { prisma } from "./prisma"
import bcrypt from "bcryptjs"

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        try {
          if (!credentials?.email || !credentials?.password) {
            throw new Error("Email ve şifre gerekli")
          }

          const emailNormalized = (credentials.email as string).trim().toLowerCase()

          const admin = await prisma.admin.findFirst({
            where: {
              email: { equals: emailNormalized, mode: "insensitive" },
            },
          })

          if (!admin) {
            throw new Error("Geçersiz email veya şifre")
          }

          const isPasswordValid = await bcrypt.compare(
            credentials.password as string,
            admin.password
          )

          if (!isPasswordValid) {
            throw new Error("Geçersiz email veya şifre")
          }

          return {
            id: admin.id,
            email: admin.email,
            name: admin.name,
            rol: admin.rol,
            kurumSube: admin.kurumSube,
          }
        } catch (error) {
          console.error("Auth error:", error)
          throw error
        }
      }
    })
  ],
  session: {
    strategy: "jwt",
    maxAge: 24 * 60 * 60, // 24 saat
  },
  pages: {
    signIn: "/admin/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.rol = user.rol
        token.kurumSube = user.kurumSube
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.rol = (token.rol as string | undefined) ?? "SUBE_ADMIN"
        session.user.kurumSube = (token.kurumSube as string | null | undefined) ?? null
      }
      return session
    }
  },
  secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
  debug: process.env.NODE_ENV === 'development',
  trustHost: true, // Vercel için gerekli
})

