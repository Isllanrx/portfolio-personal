import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { Dictionary } from '@/i18n/get-dictionary'

const IMAGE_SIZES = '(min-width: 1024px) 560px, 100vw'

export function PlaygroundEntry({ dict }: { dict: Dictionary }) {
  const t = dict.playground.entry
  const href = '/playground'

  return (
    <section id="playground" className="scroll-mt-20 border-t border-border px-6 py-16 md:px-12 lg:px-24 lg:py-24">
      <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-14">
        <div className="flex flex-col gap-6">
          <div>
            <h2 className="mb-4 text-3xl font-bold tracking-tight lg:text-5xl">{t.title}</h2>
            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground text-pretty">{t.description}</p>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {t.points.map((point) => (
              <li key={point} className="flex items-center gap-3 py-3 text-sm text-foreground">
                <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
          <Link
            href={href}
            className="group inline-flex h-11 w-fit items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/20 outline-none transition-all hover:opacity-90 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98]"
          >
            {t.cta}
            <ArrowRight className="size-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5" />
          </Link>
        </div>

        <Link
          href={href}
          tabIndex={-1}
          aria-hidden="true"
          className="group relative block overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_-28px_rgba(0,0,0,0.45)]"
        >
          <Image
            src="/playground/pipeline-dark.webp"
            alt={t.imageAlt}
            width={1200}
            height={900}
            sizes={IMAGE_SIZES}
            className="hidden h-auto w-full transition-transform duration-700 ease-out group-hover:scale-[1.02] dark:block"
          />
          <Image
            src="/playground/pipeline-light.webp"
            alt={t.imageAlt}
            width={1200}
            height={900}
            sizes={IMAGE_SIZES}
            className="h-auto w-full transition-transform duration-700 ease-out group-hover:scale-[1.02] dark:hidden"
          />
        </Link>
      </div>
    </section>
  )
}
