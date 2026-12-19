import type { Dictionary } from '@/i18n/get-dictionary'

export type PlaygroundDictionary = Dictionary['playground']

const NUMBER_LOCALES: Record<string, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' }

export function numberLocale(locale: string) {
  return NUMBER_LOCALES[locale] ?? 'pt-BR'
}

export function fillTemplate(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
}
