'use client'
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { PlaygroundDictionary } from './types'

type Mode = 'pipeline' | 'benchmark'

const MODES: readonly Mode[] = ['pipeline', 'benchmark']

function LabPlaceholder() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8" aria-hidden="true">
      <div className="h-[62vh] min-h-[380px] rounded-2xl border border-border bg-card/40 lg:h-[min(74vh,720px)]" />
      <div className="hidden lg:block" />
    </div>
  )
}

const PipelineLab = dynamic(() => import('./pipeline/pipeline-lab').then((mod) => mod.PipelineLab), {
  ssr: false,
  loading: LabPlaceholder,
})

const BenchmarkLab = dynamic(() => import('./benchmark/benchmark-lab').then((mod) => mod.BenchmarkLab), {
  ssr: false,
  loading: LabPlaceholder,
})

function modeFromHash(): Mode {
  return window.location.hash === '#benchmark' ? 'benchmark' : 'pipeline'
}

export function PlaygroundApp({ t, locale }: { t: PlaygroundDictionary; locale: string }) {
  const [mode, setMode] = useState<Mode>('pipeline')
  const tabs = useRef<Record<Mode, HTMLButtonElement | null>>({ pipeline: null, benchmark: null })

  useEffect(() => {
    const sync = () => setMode(modeFromHash())
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const select = (next: Mode) => {
    setMode(next)
    window.history.replaceState(null, '', next === 'pipeline' ? window.location.pathname : `#${next}`)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') {
      return
    }
    event.preventDefault()
    const index = MODES.indexOf(mode)
    const next =
      event.key === 'Home'
        ? MODES[0]
        : event.key === 'End'
          ? MODES[MODES.length - 1]
          : MODES[(index + (event.key === 'ArrowRight' ? 1 : MODES.length - 1)) % MODES.length]
    select(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-6 pb-20 pt-28 md:px-12 lg:pt-32">
      <header className="mb-10 flex flex-col gap-8 lg:mb-12 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-bold tracking-tight text-balance md:text-5xl lg:text-6xl">{t.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground text-pretty">{t.lead}</p>
        </div>
        <div
          role="tablist"
          aria-label={t.modes.label}
          onKeyDown={onKeyDown}
          className="inline-flex w-full shrink-0 rounded-xl border border-border bg-card/60 p-1 sm:w-auto"
        >
          {MODES.map((item) => {
            const selected = item === mode
            return (
              <button
                key={item}
                ref={(node) => {
                  tabs.current[item] = node
                }}
                id={`tab-${item}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="playground-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => select(item)}
                className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold sm:px-4 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:flex-none ${
                  selected ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.modes[item]}
              </button>
            )
          })}
        </div>
      </header>

      <div id="playground-panel" role="tabpanel" aria-labelledby={`tab-${mode}`}>
        {mode === 'pipeline' ? <PipelineLab t={t} locale={locale} /> : <BenchmarkLab t={t} locale={locale} />}
      </div>
    </div>
  )
}
