import { MathUtils } from 'three'
import type { FlowSource } from '@/shared/engine/flow-source'
import type { BloomConfig } from './effects'
import { createFlowPoints } from './flow-points'
import { createStage } from './stage'
import { isDarkTheme, observeTheme, themeColor } from './theme-colors'

export interface FlowFieldEffects {
  bloom?: BloomConfig
  trails?: number
}

export interface FlowFieldOptions {
  count: number
  seed: number
  pointSize: number
  opacity: number
  cameraZ: number
  pointerForce: number
  animate: boolean
  warmupSteps: number
  maxPixelRatio: number
  pointerTarget: HTMLElement
  effects?: FlowFieldEffects
  onMetrics?: (metrics: FlowMetrics) => void
}

export interface FlowMetrics {
  stepMs: number
  fps: number
  count: number
}

export interface FlowField {
  setSource(source: FlowSource): void
  setCount(count: number): void
  setAnimate(animate: boolean): void
  dispose(): void
}

const FOV = 42
const METRICS_INTERVAL = 0.25
const SMOOTHING = 0.1
const TILT_X = -0.22
const SWAY_Y = 0.3
const SWAY_SPEED = 0.12

export function createFlowField(canvas: HTMLCanvasElement, initial: FlowSource, options: FlowFieldOptions): FlowField {
  let pointerX = 0
  let pointerY = 0
  let pointerActive = 0
  let pointerTarget = 0
  let halfWidth = 1
  let halfHeight = 1
  let stepMs = 0
  let fps = 60
  let sinceMetrics = 0
  let elapsed = 0
  let animate = options.animate
  let disposed = false
  let effectsRequest = 0

  const flow = createFlowPoints(initial, {
    count: options.count,
    seed: options.seed,
    pointSize: options.pointSize,
    opacity: options.opacity,
    warmupSteps: options.warmupSteps,
    pixelRatio: Math.min(window.devicePixelRatio || 1, options.maxPixelRatio),
  })
  flow.object.rotation.x = TILT_X

  const stage = createStage(canvas, {
    fov: FOV,
    cameraZ: options.cameraZ,
    maxPixelRatio: options.maxPixelRatio,
    animate,
    onResize(width, height) {
      halfHeight = Math.tan(MathUtils.degToRad(FOV / 2)) * options.cameraZ
      halfWidth = halfHeight * (width / height)
    },
    onFrame(dt) {
      pointerActive += (pointerTarget - pointerActive) * Math.min(1, dt * 6)
      elapsed += dt
      flow.object.rotation.y = Math.sin(elapsed * SWAY_SPEED) * SWAY_Y
      const stepTime = flow.step(dt, pointerX, pointerY, options.pointerForce * pointerActive)
      stepMs = stepMs === 0 ? stepTime : stepMs + (stepTime - stepMs) * SMOOTHING
      fps += (1 / Math.max(dt, 1e-3) - fps) * SMOOTHING
      sinceMetrics += dt
      if (options.onMetrics && sinceMetrics >= METRICS_INTERVAL) {
        sinceMetrics = 0
        options.onMetrics({ stepMs, fps, count: flow.count() })
      }
    },
  })
  stage.scene.add(flow.object)

  const applyEffects = () => {
    const effects = options.effects
    const request = ++effectsRequest
    if (!effects || !animate || !isDarkTheme()) {
      stage.setPipeline(null)
      return
    }
    import('./effects')
      .then(({ createEffects }) => {
        if (disposed || request !== effectsRequest) {
          return
        }
        stage.setPipeline(
          createEffects(stage.renderer, stage.scene, stage.camera, {
            background: themeColor('--background', '#0b0f14'),
            bloom: effects.bloom,
            trails: effects.trails,
          }),
        )
      })
      .catch(() => {
        if (!disposed) {
          stage.setPipeline(null)
        }
      })
  }

  applyEffects()
  stage.requestRender()

  const stopTheme = observeTheme(() => {
    flow.applyTheme()
    applyEffects()
    stage.requestRender()
  })

  const onPointerMove = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    pointerX = ((event.clientX - rect.left) / rect.width) * 2 * halfWidth - halfWidth
    pointerY = -(((event.clientY - rect.top) / rect.height) * 2 * halfHeight - halfHeight)
    pointerTarget = 1
  }
  const onPointerLeave = () => {
    pointerTarget = 0
  }
  options.pointerTarget.addEventListener('pointermove', onPointerMove, { passive: true })
  options.pointerTarget.addEventListener('pointerleave', onPointerLeave)

  return {
    setSource(next) {
      flow.setSource(next)
      stepMs = 0
      stage.requestRender()
    },
    setCount(next) {
      flow.setCount(next)
      stage.requestRender()
    },
    setAnimate(next) {
      animate = next
      stage.setAnimate(next)
      applyEffects()
    },
    dispose() {
      disposed = true
      stopTheme()
      options.pointerTarget.removeEventListener('pointermove', onPointerMove)
      options.pointerTarget.removeEventListener('pointerleave', onPointerLeave)
      stage.dispose()
      flow.dispose()
    },
  }
}
