'use client'

import { useMemo } from 'react'
import { numberLocale, type PlaygroundDictionary } from '@/features/playground/types'
import type { PipelineResult } from '@/features/playground/pipeline/pipeline-engine'

interface PipelineLedgerProps {
  t: PlaygroundDictionary
  locale: string
  result: PipelineResult | null
}

interface Figure {
  value: number | null
  label: string
}

interface Stage {
  key: string
  name: string
  hint: string
  swatch: string
  primary: Figure
  secondary: Figure[]
}

const BYTES_PER_MB = 1024 * 1024

function buildStages(t: PlaygroundDictionary, result: PipelineResult | null): Stage[] {
  const textColumns = result ? result.columns.filter((column) => !column.numeric).length : null

  return [
    {
      key: 'bronze',
      name: t.pipeline.bronze,
      hint: t.pipeline.bronzeHint,
      swatch: 'oklch(0.62 0.11 55)',
      primary: { value: result?.rowsTotal ?? null, label: t.pipeline.rows },
      secondary: [
        { value: result?.rowsMalformed ?? null, label: t.pipeline.malformed },
        { value: result?.rowsBlank ?? null, label: t.pipeline.blank },
      ],
    },
    {
      key: 'silver',
      name: t.pipeline.silver,
      hint: t.pipeline.silverHint,
      swatch: 'oklch(0.74 0.01 250)',
      primary: { value: result?.rowsSilver ?? null, label: t.pipeline.valid },
      secondary: [{ value: result?.rowsDropped ?? null, label: t.pipeline.dropped }],
    },
    {
      key: 'gold',
      name: t.pipeline.gold,
      hint: t.pipeline.goldHint,
      swatch: 'oklch(0.8 0.13 85)',
      primary: { value: result?.numericColumns.length ?? null, label: t.pipeline.numericColumns },
      secondary: [{ value: textColumns, label: t.pipeline.textColumns }],
    },
  ]
}

export function PipelineLedger({ t, locale, result }: PipelineLedgerProps) {
  const tag = numberLocale(locale)
  const formats = useMemo(
    () => ({
      integer: new Intl.NumberFormat(tag),
      ms: new Intl.NumberFormat(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      rate: new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }),
    }),
    [tag],
  )

  const stages = buildStages(t, result)
  const throughput = result && result.ms > 0 ? result.bytes / BYTES_PER_MB / (result.ms / 1000) : null
  const show = (value: number | null) => (value === null ? '—' : formats.integer.format(value))

  return (
    <div className="flex flex-col gap-5">
      <ol className="relative flex flex-col gap-5 before:absolute before:bottom-2 before:left-[3.5px] before:top-2 before:w-px before:bg-border">
        {stages.map((stage) => (
          <li key={stage.key} className="relative grid grid-cols-[8px_minmax(0,1fr)] gap-x-3">
            <span
              aria-hidden
              className="relative mt-[5px] size-2 rounded-[2px]"
              style={{ backgroundColor: stage.swatch }}
            />
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium">{stage.name}</span>
                  <span className="text-xs text-muted-foreground">{stage.hint}</span>
                </div>
                <p className="text-sm">
                  <span className="font-mono tabular-nums">{show(stage.primary.value)}</span>
                  <span className="ml-1.5 text-xs text-muted-foreground">{stage.primary.label}</span>
                </p>
              </div>
              <p className="text-right text-xs text-muted-foreground">
                {stage.secondary.map((item, index) => (
                  <span key={item.label}>
                    {index > 0 ? ' · ' : ''}
                    <span className="font-mono tabular-nums">{show(item.value)}</span> {item.label}
                  </span>
                ))}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {result ? (
        <p className="text-xs text-muted-foreground">
          {t.pipeline.time}{' '}
          <span className="font-mono tabular-nums text-foreground">{formats.ms.format(result.ms)} ms</span>
          {throughput !== null ? (
            <>
              {' · '}
              {t.pipeline.throughput}{' '}
              <span className="font-mono tabular-nums text-foreground">{formats.rate.format(throughput)} MB/s</span>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
