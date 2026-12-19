'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Gauge, RotateCcw } from 'lucide-react'
import { createEngine } from '@/shared/engine/engine'
import { wasmFlow } from '@/shared/engine/flow-source'
import { createFlowField, type FlowField, type FlowMetrics } from '@/shared/three/flow-field'
import { sceneFailure, type SceneFailure } from '@/shared/three/webgl'
import { Button } from '@/shared/ui/button'
import { numberLocale, type PlaygroundDictionary } from '../types'
import { BenchmarkResult, type BenchmarkOutcome } from './benchmark-result'
import { measureEngines } from './measure'

type Status = 'loading' | 'ready' | 'error'

const SEED = 1337
const MEASURE_STEPS = 120
const MIN_PARTICLES = 4000
const MAX_PARTICLES = 40000
const PARTICLE_STEP = 2000
const DEFAULT_PARTICLES = 16000
const EFFECTS = { bloom: { strength: 0.9, radius: 0.5, threshold: 0.2 }, trails: 0.86 }

const focusRing = 'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

export function BenchmarkLab({ t, locale }: { t: PlaygroundDictionary; locale: string }) {
  const reduced = useReducedMotion() ?? false
  const panelRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fieldRef = useRef<FlowField | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const countRef = useRef(DEFAULT_PARTICLES)

  const [status, setStatus] = useState<Status>('loading')
  const [webgl, setWebgl] = useState(false)
  const [simd, setSimd] = useState(false)
  const [failure, setFailure] = useState<SceneFailure | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [count, setCount] = useState(DEFAULT_PARTICLES)
  const [metrics, setMetrics] = useState<FlowMetrics | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [outcome, setOutcome] = useState<BenchmarkOutcome | null>(null)

  const language = numberLocale(locale)
  const countFormat = useMemo(() => new Intl.NumberFormat(language), [language])
  const stepFormat = useMemo(
    () => new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [language],
  )
  const fpsFormat = useMemo(() => new Intl.NumberFormat(language, { maximumFractionDigits: 0 }), [language])

  useEffect(() => {
    let cancelled = false
    let field: FlowField | null = null

    createEngine()
      .then((loaded) => {
        if (cancelled) return
        setSimd(loaded.simd)
        const canvas = canvasRef.current
        const panel = panelRef.current
        if (canvas && panel) {
          try {
            field = createFlowField(canvas, wasmFlow(loaded), {
              count: countRef.current,
              seed: SEED,
              pointSize: 2.6,
              opacity: 0.85,
              cameraZ: 4.4,
              pointerForce: 0.04,
              animate: false,
              warmupSteps: 60,
              maxPixelRatio: 2,
              pointerTarget: panel,
              effects: EFFECTS,
              onMetrics: setMetrics,
            })
            fieldRef.current = field
            setFailure(null)
            setWebgl(true)
          } catch (error) {
            field = null
            setFailure(sceneFailure(error))
          }
        }
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
      abortRef.current?.abort()
      field?.dispose()
      fieldRef.current = null
    }
  }, [attempt])

  const retry = () => {
    setStatus('loading')
    setFailure(null)
    setAttempt((value) => value + 1)
  }

  useEffect(() => {
    fieldRef.current?.setAnimate(webgl && !reduced && !busy)
  }, [webgl, reduced, busy])

  const changeCount = (value: number) => {
    countRef.current = value
    setCount(value)
    fieldRef.current?.setCount(value)
  }

  const run = async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    setFailed(false)
    setOutcome(null)
    fieldRef.current?.setAnimate(false)
    try {
      const result = await measureEngines({
        count,
        steps: MEASURE_STEPS,
        seed: SEED,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      setOutcome({ ...result, count, steps: MEASURE_STEPS })
    } catch (error) {
      if (controller.signal.aborted) return
      if (!(error instanceof DOMException && error.name === 'AbortError')) setFailed(true)
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  const ready = status === 'ready'
  const wasmName = simd ? `${t.benchmark.wasm} · SIMD128` : t.benchmark.wasm
  const failureMessage =
    failure === 'unsupported' ? t.webglError : failure === 'context' ? t.contextError : failure === 'module' ? t.moduleError : null
  const overlay = status === 'loading' ? t.loading : status === 'error' ? t.engineError : failureMessage
  const retryable = ready && (failure === 'context' || failure === 'module')

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div
        ref={panelRef}
        className="relative h-[62vh] min-h-[380px] overflow-hidden rounded-2xl border border-border bg-card/40 lg:h-[min(74vh,720px)]"
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={t.benchmark.canvasLabel}
          className="block h-full w-full touch-none"
        />
        {overlay && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">
            <div className="flex max-w-xs flex-col items-center gap-3">
              <p role={status === 'loading' ? 'status' : undefined}>{overlay}</p>
              {retryable && (
                <Button variant="outline" size="sm" onClick={retry}>
                  <RotateCcw aria-hidden="true" />
                  {t.retry}
                </Button>
              )}
            </div>
          </div>
        )}
        {webgl && (
          <>
            <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
              <span className="text-foreground">{wasmName}</span>
              {metrics && (
                <>
                  <span>
                    {stepFormat.format(metrics.stepMs)} {t.benchmark.step}
                  </span>
                  <span>
                    {fpsFormat.format(metrics.fps)} {t.benchmark.fps}
                  </span>
                </>
              )}
              <span>
                {countFormat.format(count)} {t.benchmark.particles.toLowerCase()}
              </span>
            </div>
            {reduced ? (
              <p className="pointer-events-none absolute bottom-3 left-4 right-4 text-xs text-muted-foreground">
                {t.reducedMotion}
              </p>
            ) : (
              <p className="pointer-events-none absolute bottom-3 left-4 hidden text-xs text-muted-foreground [@media(hover:hover)]:block">
                {t.benchmark.pointer}
              </p>
            )}
          </>
        )}
      </div>

      <div className="flex flex-col gap-8">
        <p className="text-sm text-muted-foreground">{t.benchmark.intro}</p>

        <section className="flex flex-col gap-5 border-t border-border pt-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <label htmlFor="benchmark-particles" className="font-medium">
                {t.benchmark.particles}
              </label>
              <output htmlFor="benchmark-particles" className="font-mono tabular-nums text-muted-foreground">
                {countFormat.format(count)}
              </output>
            </div>
            <input
              id="benchmark-particles"
              type="range"
              min={MIN_PARTICLES}
              max={MAX_PARTICLES}
              step={PARTICLE_STEP}
              value={count}
              disabled={!ready || busy}
              onChange={(event) => changeCount(Number(event.target.value))}
              className={`h-5 w-full cursor-pointer rounded-full accent-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
            />
          </div>
        </section>

        <section className="flex flex-col gap-5 border-t border-border pt-6">
          <Button onClick={run} disabled={!ready || busy} aria-busy={busy} className="self-start">
            <Gauge aria-hidden="true" />
            {busy ? t.benchmark.running : t.benchmark.run}
          </Button>
          <BenchmarkResult t={t} locale={locale} outcome={outcome} busy={busy} failed={failed} />
        </section>
      </div>
    </div>
  )
}
