import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_COOKIE, sessionCookie } from '@/lib/fit/session-cookie'

/**
 * Sends visitors without a session to sign in, and starts the cookie's 30 days
 * again on every visit. The session itself is checked by requireStaff().
 */
export function middleware(request: NextRequest) {
  const session = request.cookies.get(SESSION_COOKIE)?.value
  if (!session) return NextResponse.redirect(new URL('/login', request.url))
  const response = NextResponse.next()
  const secure = (request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol).startsWith('https')
  response.cookies.set(sessionCookie(session, secure))
  return response
}

export const config = {
  matcher: ['/admin/:path*'],
}
