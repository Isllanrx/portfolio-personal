import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

const LOCALES = ['pt', 'en', 'es'] as const
type Locale = (typeof LOCALES)[number]
const DEFAULT_LOCALE: Locale = 'pt'
const LOCALE_COOKIE = 'NEXT_LOCALE'
const ONE_YEAR = 60 * 60 * 24 * 365

function isLocale(value: string | undefined): value is Locale {
  return LOCALES.includes(value as Locale)
}

function negotiate(header: string | null): Locale {
  if (!header) {
    return DEFAULT_LOCALE
  }
  const ranked = header
    .split(',')
    .map((part) => {
      const [tag, quality] = part.trim().split(';q=')
      return { language: tag.slice(0, 2).toLowerCase(), quality: quality ? Number(quality) : 1 }
    })
    .filter((entry) => !Number.isNaN(entry.quality))
    .sort((a, b) => b.quality - a.quality)
  return ranked.find((entry) => isLocale(entry.language))?.language as Locale | undefined ?? DEFAULT_LOCALE
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const [, first] = pathname.split('/')

  if (isLocale(first)) {
    const url = request.nextUrl.clone()
    url.pathname = pathname.slice(first.length + 1) || '/'
    const response = NextResponse.redirect(url, 308)
    response.cookies.set(LOCALE_COOKIE, first, { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' })
    return response
  }

  const stored = request.cookies.get(LOCALE_COOKIE)?.value
  const locale = isLocale(stored) ? stored : negotiate(request.headers.get('accept-language'))
  const url = request.nextUrl.clone()
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`
  const response = NextResponse.rewrite(url)
  response.headers.set('Vary', 'Cookie, Accept-Language')
  return response
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|.*\\..*).*)'],
}
