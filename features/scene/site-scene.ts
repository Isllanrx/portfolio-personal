import { MathUtils, Vector3 } from 'three'
import type { Engine } from '@/shared/engine/engine'
import { wasmFlow } from '@/shared/engine/flow-source'
import { createFlowPoints, type FlowPoints } from '@/shared/three/flow-points'
import { createStage } from '@/shared/three/stage'
import { isDarkTheme, observeTheme, themeColor } from '@/shared/three/theme-colors'
import { createAmbient } from './ambient'
import { createDrift } from './drift'
import { createViewport, easeOutExpo, measureAnchor, type Viewport } from './anchor'
import { createGraph, GRAPH_LABELS } from './graph'
import { createHelix } from './helix'
import { createLabelLayer } from './labels'

export interface SiteSceneOptions {
  engine: Engine | null
  animate: boolean
  compact: boolean
  labels: HTMLElement
}

export interface SiteScene {
  setAnimate(animate: boolean): void
  dispose(): void
}

const FOV = 38
const CAMERA_Z = 10
const FLOW_BOUND = 1.75
const REVEAL_SECONDS = 1.8
const POINTER_FORCE = 0.55

interface Reveal {
  start: number | null
}

function rendered(element: HTMLElement) {
  return element.getClientRects().length > 0
}

function stageElement(name: string) {
  const matches = document.querySelectorAll<HTMLElement>(`[data-scene-stage="${name}"]`)
  return Array.from(matches).find(rendered) ?? null
}

function activeStep(viewport: Viewport) {
  const steps = Array.from(document.querySelectorAll<HTMLElement>('[data-scene-step]')).filter(rendered)
  let best = 0
  let bestDistance = Infinity
  steps.forEach((step, index) => {
    const rect = step.getBoundingClientRect()
    const distance = Math.abs(rect.top + rect.height / 2 - viewport.height * 0.45)
    if (distance < bestDistance) {
      bestDistance = distance
      best = index
    }
  })
  return { count: steps.length, active: best }
}

export function createSiteScene(canvas: HTMLCanvasElement, options: SiteSceneOptions): SiteScene {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, options.compact ? 1.5 : 1.75)
  let animate = options.animate
  let disposed = false
  let elapsed = 0
  let viewport = createViewport(1, 1, CAMERA_Z, FOV)
  let pointerNdcX = 0
  let pointerNdcY = 0
  let pointerX = 0
  let pointerY = 0
  let pointerActive = 0
  let pointerTarget = 0
  let heroVisible = false
  let heroScale = 1
  let activeSmooth = 0
  let helixCount = 0
  let effectsRequest = 0
  const graphReveal: Reveal = { start: null }
  const helixReveal: Reveal = { start: null }
  const world = new Vector3()

  const drift = options.engine ? createDrift(options.engine, { compact: options.compact, pixelRatio }) : null
  const ambient = drift ? null : createAmbient(options.compact ? 650 : 1600, pixelRatio)
  const graph = createGraph(options.compact ? 420 : 900, pixelRatio, CAMERA_Z)
  const helix = createHelix(options.compact ? 260 : 520, pixelRatio, CAMERA_Z)
  const labels = createLabelLayer(
    options.labels,
    options.compact ? GRAPH_LABELS.map((label) => ({ ...label, detail: '' })) : GRAPH_LABELS,
  )
  const flow: FlowPoints | null = options.engine
    ? createFlowPoints(wasmFlow(options.engine), {
        count: options.compact ? 6000 : 14000,
        seed: 7,
        pointSize: options.compact ? 3.2 : 3,
        opacity: 1,
        warmupSteps: 90,
        pixelRatio,
      })
    : null

  const revealOf = (state: Reveal, visible: boolean) => {
    if (!animate) {
      return 1
    }
    if (state.start === null) {
      if (!visible) {
        return 0
      }
      state.start = elapsed
    }
    return easeOutExpo((elapsed - state.start) / REVEAL_SECONDS)
  }

  const placeHero = () => {
    if (!flow) {
      return
    }
    const hero = measureAnchor(stageElement('hero'), viewport, {
      fill: 1,
      basis: options.compact ? 'width' : 'height',
      centerX: options.compact ? 0.5 : 0.64,
    })
    heroVisible = hero.visible
    flow.object.visible = hero.visible
    if (!hero.visible) {
      return
    }
    heroScale = (hero.scale / FLOW_BOUND) * (options.compact ? 1.7 : 1.3)
    flow.object.position.set(hero.x, hero.y, 0)
    flow.object.scale.setScalar(heroScale)
    flow.object.rotation.set(-0.22 + pointerActive * pointerNdcY * 0.05, Math.sin(elapsed * 0.12) * 0.3, 0)
    flow.setFade(hero.fade)
  }

  const placeGraph = () => {
    const stack = measureAnchor(stageElement('stack'), viewport, { fill: 0.82, basis: 'min' })
    graph.object.visible = stack.visible
    if (!stack.visible) {
      labels.hide()
      return
    }
    const reveal = revealOf(graphReveal, stack.fade > 0.35)
    graph.object.position.set(stack.x, stack.y, 0)
    graph.object.scale.setScalar(stack.scale)
    graph.object.rotation.set(-0.12 + pointerNdcY * 0.1, Math.sin(elapsed * 0.16) * 0.45 + pointerNdcX * 0.25, 0)
    graph.object.updateMatrixWorld()
    graph.update(elapsed, reveal, stack.fade)
    GRAPH_LABELS.forEach((_, index) => {
      labels.place(index, graph.nodeWorld(index, world), stage.camera, viewport, stack.fade * reveal)
    })
  }

  const placeHelix = () => {
    const experience = measureAnchor(stageElement('experience'), viewport, { fill: 0.8, basis: 'height' })
    helix.object.visible = experience.visible
    if (!experience.visible) {
      return
    }
    const { count, active } = activeStep(viewport)
    if (count !== helixCount) {
      helixCount = count
      helix.setCount(count)
    }
    activeSmooth = animate ? activeSmooth + (active - activeSmooth) * 0.08 : active
    const reveal = revealOf(helixReveal, experience.fade > 0.35)
    helix.object.position.set(experience.x, experience.y, 0)
    helix.object.scale.setScalar(experience.scale)
    helix.object.rotation.set(0.18, activeSmooth * 1.1 + elapsed * 0.04, 0)
    helix.update(elapsed, reveal, experience.fade, activeSmooth)
  }

  const stage = createStage(canvas, {
    fov: FOV,
    cameraZ: CAMERA_Z,
    maxPixelRatio: options.compact ? 1.5 : 1.75,
    animate,
    onResize(width, height) {
      viewport = createViewport(width, height, CAMERA_Z, FOV)
      ambient?.setViewport(viewport, CAMERA_Z)
      drift?.setFrame(width, height, CAMERA_Z, FOV)
    },
    onFrame(dt) {
      elapsed += dt
      pointerActive += (pointerTarget - pointerActive) * Math.min(1, dt * 4)
      drift?.step(dt, window.scrollY)
      if (flow && heroVisible) {
        const halfHeight = CAMERA_Z * Math.tan(MathUtils.degToRad(FOV / 2))
        const halfWidth = halfHeight * (viewport.width / viewport.height)
        pointerX = (pointerNdcX * halfWidth - flow.object.position.x) / heroScale
        pointerY = (pointerNdcY * halfHeight - flow.object.position.y) / heroScale
        flow.step(dt, pointerX, pointerY, POINTER_FORCE * pointerActive)
      }
    },
    onRender() {
      stage.camera.updateMatrixWorld()
      ambient?.update(elapsed, window.scrollY)
      drift?.place(window.scrollY)
      placeHero()
      placeGraph()
      placeHelix()
    },
  })

  const backdrop = drift?.object ?? ambient?.object
  if (backdrop) {
    stage.scene.add(backdrop)
  }
  stage.scene.add(graph.object, helix.object)
  if (flow) {
    stage.scene.add(flow.object)
  }

  const applyEffects = () => {
    const request = ++effectsRequest
    if (!animate || options.compact || !isDarkTheme()) {
      stage.setPipeline(null)
      return
    }
    import('@/shared/three/effects')
      .then(({ createEffects }) => {
        if (disposed || request !== effectsRequest) {
          return
        }
        stage.setPipeline(
          createEffects(stage.renderer, stage.scene, stage.camera, {
            background: themeColor('--background', '#0b0f14'),
            bloom: { strength: 0.6, radius: 0.35, threshold: 0.2 },
          }),
        )
      })
      .catch(() => {
        if (!disposed) {
          stage.setPipeline(null)
        }
      })
  }

  const stopTheme = observeTheme(() => {
    ambient?.applyTheme()
    drift?.applyTheme()
    graph.applyTheme()
    helix.applyTheme()
    flow?.applyTheme()
    applyEffects()
    stage.requestRender()
  })

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') {
      return
    }
    pointerNdcX = (event.clientX / Math.max(viewport.width, 1)) * 2 - 1
    pointerNdcY = -((event.clientY / Math.max(viewport.height, 1)) * 2 - 1)
    pointerTarget = 1
  }
  const onPointerLeave = () => {
    pointerTarget = 0
  }
  const onScroll = () => {
    if (!animate) {
      stage.requestRender()
    }
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onPointerLeave)
  window.addEventListener('scroll', onScroll, { passive: true })
  applyEffects()
  stage.requestRender()

  return {
    setAnimate(next) {
      animate = next
      stage.setAnimate(next)
      applyEffects()
      stage.requestRender()
    },
    dispose() {
      disposed = true
      stopTheme()
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('scroll', onScroll)
      stage.dispose()
      labels.dispose()
      ambient?.dispose()
      drift?.dispose()
      graph.dispose()
      helix.dispose()
      flow?.dispose()
    },
  }
}
