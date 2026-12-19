'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { importWithRetry, sceneFailure, type SceneFailure } from '@/shared/three/webgl'
import type { PipelineScene } from '@/features/playground/pipeline/pipeline-scene'
import type { ChartView } from '@/features/playground/pipeline/chart-views'
import type { PointHit } from '@/features/playground/pipeline/point-picker'
import type { AxisSpec } from '@/features/playground/pipeline/chart-frame'

interface Presented {
  points: Float32Array
  rejected: number
  axes: readonly AxisSpec[]
}

export function usePipelineScene(reduced: boolean, onInspect: (hit: PointHit | null) => void) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<PipelineScene | null>(null)
  const presentedRef = useRef<Presented | null>(null)
  const [failure, setFailure] = useState<SceneFailure | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [view, setActiveView] = useState<ChartView | null>('perspective')

  const present = useCallback((points: Float32Array, rejected: number, axes: readonly AxisSpec[]) => {
    presentedRef.current = { points, rejected, axes }
    sceneRef.current?.setAxes(axes)
    sceneRef.current?.show(points, rejected)
  }, [])

  const retry = useCallback(() => {
    setFailure(null)
    setAttempt((value) => value + 1)
  }, [])

  const clearInspection = useCallback(() => {
    sceneRef.current?.clearInspection()
  }, [])

  const setView = useCallback((next: ChartView) => {
    sceneRef.current?.setView(next)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const overlay = overlayRef.current
    if (!canvas || !overlay) return

    let cancelled = false
    let created: PipelineScene | null = null

    importWithRetry(() => import('@/features/playground/pipeline/pipeline-scene'))
      .then(({ createPipelineScene }) => {
        if (cancelled) return
        created = createPipelineScene(canvas, {
          animate: !reduced,
          overlay,
          onInspect,
          onViewChange: setActiveView,
        })
        sceneRef.current = created
        setActiveView('perspective')
        const last = presentedRef.current
        if (last) {
          created.setAxes(last.axes)
          created.show(last.points, last.rejected)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setFailure(sceneFailure(error))
      })

    return () => {
      cancelled = true
      created?.dispose()
      sceneRef.current = null
      onInspect(null)
    }
  }, [reduced, attempt, onInspect])

  return { canvasRef, overlayRef, present, failure, retry, clearInspection, view, setView }
}
