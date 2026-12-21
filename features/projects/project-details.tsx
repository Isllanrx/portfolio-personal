'use client'

import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { BriefcaseBusiness, Cpu } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog'

type View = 'business' | 'technical'

export interface ProjectStory {
  title: string
  business: { problem: string; solution: string; result: string }
  technical: readonly { title: string; body: string }[]
}

export interface ProjectDetailsLabels {
  businessView: string
  technicalView: string
  problem: string
  solution: string
  result: string
  close: string
}

const VIEWS: readonly View[] = ['business', 'technical']

const TRIGGER_CLASS =
  'inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-primary/40 bg-primary/10 px-2 text-xs font-semibold text-primary transition-[background-color,transform] hover:bg-primary/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

function viewIcon(view: View) {
  return view === 'business' ? <BriefcaseBusiness className="size-3.5" /> : <Cpu className="size-3.5" />
}

export function ProjectDetails({ story, labels }: { story: ProjectStory; labels: ProjectDetailsLabels }) {
  const [view, setView] = useState<View | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const id = useId()
  const label = (next: View) => (next === 'business' ? labels.businessView : labels.technicalView)

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next = view === 'business' ? 'technical' : 'business'
    setView(next)
    document.getElementById(`${id}-tab-${next}`)?.focus()
  }

  return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2 [transform:translateZ(16px)]">
        {VIEWS.map((option) => (
          <button
            key={option}
            type="button"
            className={TRIGGER_CLASS}
            onClick={(event) => {
              trigger.current = event.currentTarget
              setView(option)
            }}
          >
            {viewIcon(option)}
            {label(option)}
          </button>
        ))}
      </div>

      <Dialog open={view !== null} onOpenChange={(open) => !open && setView(null)}>
        <DialogContent
          closeLabel={labels.close}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            trigger.current?.focus()
          }}
          className="max-h-[88dvh] gap-5 overflow-y-auto rounded-2xl p-6 sm:max-w-2xl md:p-8"
        >
          <div className="pr-8">
            <DialogTitle className="text-2xl font-bold leading-tight tracking-tight">{story.title}</DialogTitle>
            <DialogDescription className="sr-only">
              {labels.businessView} · {labels.technicalView}
            </DialogDescription>
          </div>

          <div role="tablist" aria-label={story.title} className="sticky top-0 z-10 grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted p-1 shadow-sm">
            {VIEWS.map((option) => {
              const selected = view === option
              return (
                <button
                  key={option}
                  id={`${id}-tab-${option}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`${id}-panel`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setView(option)}
                  onKeyDown={onTabKey}
                  className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {viewIcon(option)}
                  {label(option)}
                </button>
              )
            })}
          </div>

          <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${view ?? 'business'}`} className="text-[15px] leading-relaxed">
            {view === 'technical' ? (
              <ol className="flex flex-col gap-5">
                {story.technical.map((item, index) => (
                  <li key={item.title} className="grid grid-cols-[auto_1fr] gap-x-3">
                    <span className="font-mono text-xs leading-6 text-primary tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                    <div>
                      <h3 className="font-semibold text-foreground">{item.title}</h3>
                      <p className="mt-1 text-muted-foreground">{item.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <dl className="flex flex-col gap-5">
                {(['problem', 'solution', 'result'] as const).map((key) => (
                  <div key={key}>
                    <dt className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-primary">{labels[key]}</dt>
                    <dd className="mt-1.5 text-muted-foreground">{story.business[key]}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
