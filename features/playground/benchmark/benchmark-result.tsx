'use client'

import { fillTemplate, numberLocale, type PlaygroundDictionary } from '../types'
import type { MeasureResult } from './measure'

export interface BenchmarkOutcome extends MeasureResult {
  count: number
  steps: number
}

interface BenchmarkResultProps {
  t: PlaygroundDictionary
  locale: string
  outcome: BenchmarkOutcome | null
  busy: boolean
  failed: boolean
}

const TIE_THRESHOLD = 1.05

function verdictText(t: PlaygroundDictionary, outcome: BenchmarkOutcome, factorFormat: Intl.NumberFormat) {
  const { wasmMs, jsMs } = outcome
  const slower = Math.max(wasmMs, jsMs)
  const faster = Math.min(wasmMs, jsMs)
  const ratio = faster > 0 ? slower / faster : 1
  if (ratio < TIE_THRESHOLD) {
    return t.benchmark.tie
  }
  const engine = wasmMs < jsMs ? t.benchmark.wasm : t.benchmark.js
  return fillTemplate(t.benchmark.faster, { engine, factor: factorFormat.format(ratio) })
}

export function BenchmarkResult({ t, locale, outcome, busy, failed }: BenchmarkResultProps) {
  const language = numberLocale(locale)
  const msFormat = new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const factorFormat = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const countFormat = new Intl.NumberFormat(language)

  const slowest = outcome ? Math.max(outcome.wasmMs, outcome.jsMs) : 0
  const rows = outcome
    ? [
        { key: 'wasm', name: t.benchmark.wasm, ms: outcome.wasmMs, bar: 'bg-primary' },
        { key: 'js', name: t.benchmark.js, ms: outcome.jsMs, bar: 'bg-muted-foreground/60' },
      ]
    : []

  let live = ''
  if (busy) {
    live = t.benchmark.running
  } else if (failed) {
    live = t.engineError
  } else if (outcome) {
    live = verdictText(t, outcome, factorFormat)
  }

  return (
    <div className="flex flex-col gap-4">
      {outcome && !busy && (
        <>
          <h2 className="text-sm font-semibold">{t.benchmark.resultTitle}</h2>
          <ul className="flex flex-col gap-3">
            {rows.map((row) => (
              <li key={row.key} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <span>{row.name}</span>
                  <span className="font-mono tabular-nums">
                    {msFormat.format(row.ms)} <span className="text-muted-foreground">{t.benchmark.step}</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-border/60">
                  <div
                    className={`h-full rounded-full ${row.bar}`}
                    style={{ width: `${slowest > 0 ? (row.ms / slowest) * 100 : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <p aria-live="polite" className="min-h-5 text-sm font-medium">
        {live}
      </p>
      {outcome && !busy && (
        <div className="flex flex-col gap-2 text-xs text-muted-foreground">
          <p className="tabular-nums">
            {fillTemplate(t.benchmark.median, {
              steps: String(outcome.steps),
              count: countFormat.format(outcome.count),
            })}
          </p>
          <p>{t.benchmark.note}</p>
        </div>
      )}
    </div>
  )
}
