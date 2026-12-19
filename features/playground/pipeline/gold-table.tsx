'use client'

import { useMemo } from 'react'
import { numberLocale, type PlaygroundDictionary } from '@/features/playground/types'
import type { ColumnProfile } from '@/features/playground/pipeline/pipeline-engine'

interface GoldTableProps {
  t: PlaygroundDictionary
  locale: string
  columns: readonly ColumnProfile[]
}

const COMPACT_THRESHOLD = 1_000_000

function createFormatters(locale: string) {
  const tag = numberLocale(locale)
  const significant = new Intl.NumberFormat(tag, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
  const compact = new Intl.NumberFormat(tag, { notation: 'compact', maximumFractionDigits: 1 })
  const integer = new Intl.NumberFormat(tag)

  return {
    stat(value: number) {
      if (!Number.isFinite(value)) return '—'
      return Math.abs(value) >= COMPACT_THRESHOLD ? compact.format(value) : significant.format(value)
    },
    count(value: number) {
      return integer.format(value)
    },
  }
}

export function GoldTable({ t, locale, columns }: GoldTableProps) {
  const format = useMemo(() => createFormatters(locale), [locale])
  const headings = [t.pipeline.min, t.pipeline.mean, t.pipeline.max, t.pipeline.std, t.pipeline.nulls]

  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1">
      <table className="w-full min-w-[340px] border-collapse text-xs">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="py-2 pr-3 text-left font-medium">
              {t.pipeline.column}
            </th>
            {headings.map((heading) => (
              <th key={heading} scope="col" className="px-2 py-2 text-right font-medium">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {columns.map((column) => (
            <tr key={column.index} className="border-b border-border/60 last:border-b-0">
              <th scope="row" className="max-w-[9rem] truncate py-2 pr-3 text-left font-medium text-foreground">
                {column.name}
              </th>
              <td className="px-2 py-2 text-right">{format.stat(column.min)}</td>
              <td className="px-2 py-2 text-right">{format.stat(column.mean)}</td>
              <td className="px-2 py-2 text-right">{format.stat(column.max)}</td>
              <td className="px-2 py-2 text-right">{format.stat(column.std)}</td>
              <td className="px-2 py-2 text-right text-muted-foreground">{format.count(column.nulls)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
