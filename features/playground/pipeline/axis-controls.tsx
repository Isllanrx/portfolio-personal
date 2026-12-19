'use client'

import type { PlaygroundDictionary } from '@/features/playground/types'
import { NO_AXIS, columnFormat, type PipelineResult } from '@/features/playground/pipeline/pipeline-engine'
import type { AxisSpec } from '@/features/playground/pipeline/chart-frame'
import { SAMPLE_AXES } from '@/features/playground/pipeline/sample-dataset'

export type Axes = [number, number, number]

export const NO_AXES: Axes = [NO_AXIS, NO_AXIS, NO_AXIS]

const SELECT_CLASS =
  'h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50'

export function defaultAxes(result: PipelineResult): Axes {
  const byName = SAMPLE_AXES.map((name) => result.numericColumns.find((column) => column.name === name))

  if (byName.every((column) => column !== undefined)) {
    return byName.map((column) => column.index) as Axes
  }

  const axes: Axes = [...NO_AXES]
  result.numericColumns.slice(0, 3).forEach((column, slot) => {
    axes[slot] = column.index
  })
  return axes
}

export function axisSpecs(result: PipelineResult, axes: Axes, tag: string): AxisSpec[] {
  return axes.map((index) => {
    const column = result.numericColumns.find((candidate) => candidate.index === index)
    if (!column) return { name: '', ticks: [] }
    const format = columnFormat(column, tag)
    const ticks = [column.min, (column.min + column.max) / 2, column.max].map((value) => format.format(value))
    return { name: column.name, ticks }
  })
}

interface AxisControlsProps {
  t: PlaygroundDictionary
  axes: Axes
  result: PipelineResult | null
  disabled: boolean
  onChange: (slot: number, value: string) => void
}

export function AxisControls({ t, axes, result, disabled, onChange }: AxisControlsProps) {
  const slots = [t.pipeline.axisX, t.pipeline.axisY, t.pipeline.axisZ]
  const inert = disabled || !result || result.numericColumns.length === 0

  return (
    <div className="flex flex-col gap-3">
      {slots.map((label, slot) => (
        <label key={label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3 text-sm">
          <span className="text-muted-foreground">{label}</span>
          <select
            value={String(axes[slot])}
            onChange={(event) => onChange(slot, event.target.value)}
            disabled={inert}
            className={SELECT_CLASS}
          >
            {axes[slot] === NO_AXIS ? <option value={String(NO_AXIS)}>—</option> : null}
            {result?.numericColumns.map((column) => (
              <option key={column.index} value={String(column.index)}>
                {column.name}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}
