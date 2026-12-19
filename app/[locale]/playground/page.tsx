import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Header } from '@/shared/layout/header'
import { Footer } from '@/shared/layout/footer'
import { PlaygroundApp } from '@/features/playground/playground-app'
import { getDictionary } from '@/i18n/get-dictionary'
import type { Locale } from '@/lib/i18n/translations'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const dict = await getDictionary(locale as Locale)

  return {
    title: dict.playground.metaTitle,
    description: dict.playground.metaDescription,
    alternates: {
      canonical: '/playground',
    },
    openGraph: {
      title: `${dict.playground.metaTitle} | Isllan Toso`,
      description: dict.playground.metaDescription,
      url: '/playground',
    },
  }
}

export default async function PlaygroundPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const dict = await getDictionary(locale as Locale)

  return (
    <>
      <Header dict={dict} locale={locale} />
      <main id="main" tabIndex={-1} className="outline-none">
        <PlaygroundApp t={dict.playground} locale={locale} />
      </main>
      <Suspense>
        <Footer dict={dict} />
      </Suspense>
    </>
  )
}
