// Shared with the middleware, so nothing here may touch the database.

export const SESSION_COOKIE = "zoro_session"
export const SESSION_DAYS = 30

/** Browsers drop the cookie after 30 days; every visit starts the 30 days again. */
export function sessionCookie(value: string, secure: boolean) {
  return { name: SESSION_COOKIE, value, httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge: SESSION_DAYS * 86_400 }
}
