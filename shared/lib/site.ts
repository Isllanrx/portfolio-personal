export const SITE_URL = 'https://isllan.dev'

export const LOCALES = ['pt', 'en', 'es'] as const

export type SiteLocale = (typeof LOCALES)[number]

export const LOCALE_COOKIE = 'NEXT_LOCALE'

export const PAGES = [
  { path: '', priority: 1, changeFrequency: 'weekly' },
  { path: '/playground', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/certifications', priority: 0.6, changeFrequency: 'monthly' },
] as const

export const PROFILES = {
  github: 'https://github.com/Isllanrx',
  linkedin: 'https://www.linkedin.com/in/isllantoso',
}

export function pageUrl(path = '') {
  return `${SITE_URL}${path}`
}
