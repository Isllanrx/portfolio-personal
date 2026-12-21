'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Play, RotateCcw, Upload } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { numberLocale, type PlaygroundDictionary } from '@/features/playground/types'
import { MAX_INPUT_BYTES, type PipelineResult } from '@/features/playground/pipeline/pipeline-engine'
import { SAMPLE_NAME } from '@/features/playground/pipeline/sample-dataset'
import { processFile, processSample, projectAxes } from '@/features/playground/pipeline/pipeline-client'
import { ENGINE_FAILURE } from '@/features/playground/pipeline/pipeline-protocol'
import {
  AxisControls,
  NO_AXES,
  axisSpecs,
  defaultAxes,
  type Axes,
} from '@/features/playground/pipeline/axis-controls'
import { GoldTable } from '@/features/playground/pipeline/gold-table'
import { PipelineLedger } from '@/features/playground/pipeline/pipeline-ledger'
import { PointTooltip } from '@/features/playground/pipeline/point-tooltip'
import type { PointHit } from '@/features/playground/pipeline/point-picker'
import { usePipelineScene } from '@/features/playground/pipeline/use-pipeline-scene'
import { ViewSwitch } from '@/features/playground/pipeline/view-switch'

type ErrorKey = keyof PlaygroundDictionary['pipeline']['errors']

interface PipelineLabProps {
  t: PlaygroundDictionary
  locale: string
}

interface Source {
  name: string
  bytes: number
}

const BYTES_PER_KB = 1024
const BYTES_PER_MB = 1024 * 1024

export function PipelineLab({ t, locale }: PipelineLabProps) {
  const reduced = useReducedMotion() ?? false
  const tag = numberLocale(locale)
  const formats = useMemo(
    () => ({
      integer: new Intl.NumberFormat(tag),
      size: new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }),
    }),
    [tag],
  )

  const [ready, setReady] = useState(false)
  const [engineFailed, setEngineFailed] = useState(false)
  const [result, setResult] = useState<PipelineResult | null>(null)
  const [source, setSource] = useState<Source | null>(null)
  const [axes, setAxes] = useState<Axes>(NO_AXES)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ErrorKey | null>(null)
  const [dragging, setDragging] = useState(false)
  const [hit, setHit] = useState<PointHit | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)
  const runRef = useRef({ current: 0 })
  const { canvasRef, overlayRef, present, failure, retry, clearInspection, view, setView } = usePipelineScene(
    reduced,
    setHit,
  )
  const axisColumns = useMemo(
    () => axes.map((index) => result?.numericColumns.find((column) => column.index === index) ?? null),
    [axes, result],
  )

  const execute = useCallback(
    async (name: string, process: () => Promise<PipelineResult>) => {
      const run = runRef.current
      const id = ++run.current
      setBusy(true)
      setError(null)

      let next: PipelineResult
      try {
        next = await process()
      } catch (failure) {
        if (id !== run.current) return
        setBusy(false)
        if (failure instanceof Error && failure.message === ENGINE_FAILURE) setEngineFailed(true)
        else setError('read')
        return
      }
      if (id !== run.current) return
      setReady(true)
      setBusy(false)

      if (next.status === 'too-large') {
        setError('tooLarge')
        return
      }
      if (next.status === 'empty') {
        setError('empty')
        return
      }

      setResult(next)
      setSource({ name, bytes: next.bytes })
      const rejected = next.rowsMalformed + next.rowsDropped

      if (next.status === 'no-numeric') {
        setError('noNumeric')
        setAxes(NO_AXES)
        present(new Float32Array(0), rejected, [])
        return
      }

      const chosen = defaultAxes(next)
      let points: Float32Array
      try {
        points = await projectAxes(chosen)
      } catch {
        if (id === run.current) setError('read')
        return
      }
      if (id !== run.current) return
      setAxes(chosen)
      present(points, rejected, axisSpecs(next, chosen, tag))
    },
    [present, tag],
  )

  const runSample = useCallback(() => execute(SAMPLE_NAME, processSample), [execute])

  useEffect(() => {
    const run = runRef.current
    let active = true
    const start = () => {
      if (active) void runSample()
    }
    processSample().then(start, start)
    return () => {
      active = false
      run.current += 1
    }
  }, [runSample])

  useEffect(() => {
    if (!hit) return
    window.addEventListener('scroll', clearInspection, { passive: true })
    return () => window.removeEventListener('scroll', clearInspection)
  }, [hit, clearInspection])

  const canInteract = ready && !busy

  function acceptFile(file: File | undefined) {
    if (!ready || busy || !file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('type')
      return
    }
    if (file.size > MAX_INPUT_BYTES) {
      setError('tooLarge')
      return
    }
    void execute(file.name, async () => processFile(new Uint8Array(await file.arrayBuffer())))
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    acceptFile(file)
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    if (canInteract) setDragging(true)
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
    setDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    acceptFile(event.dataTransfer.files[0])
  }

  function changeAxis(slot: number, value: string) {
    if (!result) return
    const next: Axes = [...axes]
    next[slot] = Number(value)
    setAxes(next)
    projectAxes(next)
      .then((points) => present(points, 0, axisSpecs(result, next, tag)))
      .catch(() => setError('read'))
  }

  function formatSize(bytes: number) {
    return bytes >= BYTES_PER_MB
      ? `${formats.size.format(bytes / BYTES_PER_MB)} MB`
      : `${formats.size.format(bytes / BYTES_PER_KB)} KB`
  }

  const failureMessage =
    failure === 'unsupported' ? t.webglError : failure === 'context' ? t.contextError : failure === 'module' ? t.moduleError : null
  const retryable = failure === 'context' || failure === 'module'
  const panelMessage = engineFailed ? t.engineError : (failureMessage ?? (!ready ? t.loading : null))
  const statusMessage = busy ? t.pipeline.processing : error ? t.pipeline.errors[error] : null

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="relative h-[62vh] min-h-[380px] overflow-hidden rounded-2xl border border-border bg-card/40 lg:sticky lg:top-24 lg:h-[min(74vh,720px)] lg:self-start"
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={t.pipeline.canvasLabel}
          className="block h-full w-full touch-none"
        />
        <div ref={overlayRef} className="pointer-events-none absolute inset-0" />
        {result && result.sampled > 0 && !failure ? <ViewSwitch t={t} view={view} onSelect={setView} /> : null}
        {result && result.sampled > 0 ? (
          <span className="pointer-events-none absolute bottom-3 left-4 font-mono text-[11px] tabular-nums text-muted-foreground">
            {formats.integer.format(result.sampled)} {t.pipeline.sampled}
          </span>
        ) : null}
        <PointTooltip hit={hit} columns={axisColumns} tag={tag} />
        {panelMessage ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-8 text-center text-sm text-muted-foreground">
            <div className="flex max-w-xs flex-col items-center gap-3">
              <p role="status">{panelMessage}</p>
              {retryable && !engineFailed ? (
                <Button variant="outline" size="sm" className="pointer-events-auto" onClick={retry}>
                  <RotateCcw aria-hidden />
                  {t.retry}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
        {dragging ? (
          <div className="pointer-events-none absolute inset-3 grid place-items-center rounded-xl border border-dashed border-primary bg-background/80 text-sm font-medium text-primary">
            {t.pipeline.drop}
          </div>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-8">
        <section className="flex flex-col gap-4">
          <p className="max-w-prose text-sm text-muted-foreground">{t.pipeline.intro}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void runSample()} disabled={!canInteract}>
              <Play aria-hidden />
              {t.pipeline.sample}
            </Button>
            <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={!canInteract}>
              <Upload aria-hidden />
              {t.pipeline.upload}
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              aria-label={t.pipeline.upload}
              tabIndex={-1}
              className="sr-only"
              onChange={handleInput}
            />
          </div>
          <div aria-live="polite" className="min-h-5 text-sm">
            {statusMessage ? (
              <span className={error && !busy ? 'text-destructive' : 'text-muted-foreground'}>{statusMessage}</span>
            ) : null}
          </div>
          {source && result ? (
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-semibold">{t.pipeline.source}</h2>
              <p className="text-xs text-muted-foreground">
                <span className="font-mono tabular-nums text-foreground">{source.name}</span> ·{' '}
                <span className="font-mono tabular-nums">{formatSize(source.bytes)}</span> · {t.pipeline.delimiter}{' '}
                <span className="font-mono text-foreground">{result.delimiter === '\t' ? 'tab' : result.delimiter}</span>{' '}
                · {result.decimalComma ? t.pipeline.decimalComma : t.pipeline.decimalPoint}
              </p>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {t.pipeline.privacy} {t.pipeline.limit}
          </p>
          {reduced ? <p className="text-xs text-muted-foreground">{t.reducedMotion}</p> : null}
        </section>

        <section className="border-t border-border pt-6">
          <PipelineLedger t={t} locale={locale} result={result} />
        </section>

        <section className="flex flex-col gap-4 border-t border-border pt-6">
          <h2 className="text-sm font-semibold">{t.pipeline.axes}</h2>
          <AxisControls t={t} axes={axes} result={result} disabled={!canInteract} onChange={changeAxis} />
        </section>

        {result && result.numericColumns.length > 0 ? (
          <section className="flex flex-col gap-4 border-t border-border pt-6">
            <h2 className="text-sm font-semibold">{t.pipeline.gold}</h2>
            <GoldTable t={t} locale={locale} columns={result.numericColumns} />
          </section>
        ) : null}
      </div>
    </div>
  )
}
