import "next-auth"

type Rol = "SUPER_ADMIN" | "SUBE_ADMIN" | (string & {})

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      rol: Rol
      /** Süper adminde null */
      kurumSube: string | null
    }
  }

  interface User {
    id: string
    email: string
    name: string
    rol: Rol
    kurumSube: string | null
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string
    rol?: Rol
    kurumSube?: string | null
  }
}
