'use client'

import { useLayoutEffect, useMemo, useRef } from 'react'
import { columnFormat, type ColumnProfile } from '@/features/playground/pipeline/pipeline-engine'
import type { PointHit } from '@/features/playground/pipeline/point-picker'

interface PointTooltipProps {
  hit: PointHit | null
  columns: readonly (ColumnProfile | null)[]
  tag: string
}

const OFFSET = 14
const MARGIN = 8
function clamp(value: number, low: number, high: number) {
  return Math.min(Math.max(value, low), Math.max(low, high))
}

export function PointTooltip({ hit, columns, tag }: PointTooltipProps) {
  const ref = useRef<HTMLDivElement>(null)

  const formats = useMemo(
    () =>
      columns.map((column) => (column ? columnFormat(column, tag) : null)),
    [columns, tag],
  )

  useLayoutEffect(() => {
    const node = ref.current
    const parent = node?.parentElement
    if (!node || !parent || !hit) return
    const width = node.offsetWidth
    const height = node.offsetHeight
    const right = hit.screenX + OFFSET
    const left = right + width > parent.clientWidth - MARGIN ? hit.screenX - OFFSET - width : right
    const x = clamp(left, MARGIN, parent.clientWidth - width - MARGIN)
    const y = clamp(hit.screenY - height / 2, MARGIN, parent.clientHeight - height - MARGIN)
    node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
  }, [hit, columns])

  if (!hit) return null

  const normalized = [hit.x, hit.y, hit.z]

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 z-10 flex w-max max-w-[calc(100%-1rem)] flex-col gap-0.5 rounded-md border border-border bg-background/90 px-2 py-1 font-mono text-[11px] tabular-nums"
    >
      {columns.map((column, slot) => {
        const format = formats[slot]
        if (!column || !format) return null
        const value = column.min + ((normalized[slot] + 1) / 2) * (column.max - column.min)
        return (
          <div key={slot} className="flex items-baseline justify-between gap-4">
            <span className="text-muted-foreground">{column.name}</span>
            <span className="text-foreground">{format.format(value)}</span>
          </div>
        )
      })}
    </div>
  )
}
