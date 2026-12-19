'use client'

import type { PlaygroundDictionary } from '@/features/playground/types'
import type { ChartView } from '@/features/playground/pipeline/chart-views'

interface ViewSwitchProps {
  t: PlaygroundDictionary
  view: ChartView | null
  onSelect: (view: ChartView) => void
}

const VIEWS: readonly ChartView[] = ['perspective', 'front', 'top', 'side']

export function ViewSwitch({ t, view, onSelect }: ViewSwitchProps) {
  return (
    <div
      role="group"
      aria-label={t.pipeline.views.label}
      className="absolute left-3 top-3 flex rounded-lg border border-border bg-background/75 p-0.5 backdrop-blur-md"
    >
      {VIEWS.map((option) => {
        const active = view === option
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(option)}
            className={`min-h-8 rounded-md px-2.5 font-mono text-[11px] transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
              active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {t.pipeline.views[option]}
          </button>
        )
      })}
    </div>
  )
}
