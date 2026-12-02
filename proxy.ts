import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

/**
 * Admin sayfaları için ilk kapı: oturum çerezi yoksa giriş sayfasına yönlendirir.
 * Çerezin geçerliliği burada doğrulanmaz; asıl yetki kontrolü API uçlarında auth() ile yapılır.
 */
const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
]

export function proxy(request: NextRequest) {
  const oturumVar = SESSION_COOKIES.some((ad) => request.cookies.get(ad)?.value)

  if (!oturumVar) {
    const loginUrl = new URL("/admin/login", request.url)
    loginUrl.searchParams.set("callbackUrl", request.nextUrl.pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/admin/dashboard/:path*",
    "/admin/arsiv/:path*",
    "/admin/yedek/:path*",
    "/admin/yonetim/:path*",
  ],
}
