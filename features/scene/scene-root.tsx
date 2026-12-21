'use client'

import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import type { SiteScene } from './site-scene'

const COMPACT_QUERY = '(max-width: 767px), (pointer: coarse)'

function whenIdle(callback: () => void) {
  const hasIdle = typeof window.requestIdleCallback === 'function'
  if (hasIdle) {
    const handle = window.requestIdleCallback(callback, { timeout: 1500 })
    return () => window.cancelIdleCallback(handle)
  }
  const handle = window.setTimeout(callback, 300)
  return () => window.clearTimeout(handle)
}

export function SceneRoot() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labelsRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SiteScene | null>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    const labels = labelsRef.current
    if (!canvas || !labels) {
      return
    }
    let disposed = false

    const start = async () => {
      const [{ supportsAcceleratedWebGL }, { createSiteScene }] = await Promise.all([
        import('@/shared/three/webgl'),
        import('./site-scene'),
      ])
      if (disposed || !supportsAcceleratedWebGL()) {
        return
      }
      const engine = await import('@/shared/engine/engine')
        .then(({ createEngine }) => createEngine())
        .catch(() => null)
      if (disposed) {
        return
      }
      sceneRef.current = createSiteScene(canvas, {
        engine,
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        compact: window.matchMedia(COMPACT_QUERY).matches,
        labels,
      })
    }

    const cancelIdle = whenIdle(() => {
      start().catch(() => {
        canvas.hidden = true
      })
    })

    return () => {
      disposed = true
      cancelIdle()
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.setAnimate(!reduced)
  }, [reduced])

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 print:hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
      <div ref={labelsRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-[5] overflow-hidden print:hidden" />
    </>
  )
}
