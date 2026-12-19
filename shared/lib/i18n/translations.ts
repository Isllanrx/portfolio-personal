import { en } from './locales/en'
import { es } from './locales/es'
import { pt } from './locales/pt'

export const translations = { pt, en, es } as const

export type Locale = keyof typeof translations
export type Translations = typeof translations.pt
