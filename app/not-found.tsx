import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Página não encontrada | Isllan Toso', robots: { index: false } }

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="flex max-w-md flex-col items-center gap-5">
        <p className="font-mono text-sm tracking-[0.3em] text-primary">404</p>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Página não encontrada</h1>
        <p className="text-muted-foreground">
          O endereço pode ter mudado ou nunca ter existido. <span lang="en">This page could not be found.</span>
        </p>
        <Link
          href="/"
          className="mt-2 inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Voltar ao início
        </Link>
      </div>
    </main>
  )
}
