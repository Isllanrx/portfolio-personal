import { Group, MathUtils } from 'three'
import type { Engine } from '@/shared/engine/engine'
import { wasmFlow } from '@/shared/engine/flow-source'
import { createFlowPoints } from '@/shared/three/flow-points'

export interface Drift {
  readonly object: Group
  setFrame(width: number, height: number, cameraZ: number, fov: number): void
  step(dt: number, scrollY: number): void
  place(scrollY: number): void
  applyTheme(): void
  dispose(): void
}

interface DriftOptions {
  compact: boolean
  pixelRatio: number
}

const SLOT = 1
const BOUND = 1.75
const DEPTH = -3
const COVER = 1.3
const SCROLL_TILT = 0.00028
const SCROLL_SHIFT = 0.0009
const WARP_GAIN = 0.0035
const MAX_WARP = 4
const SPIN = 0.035

export function createDrift(engine: Engine, options: DriftOptions): Drift {
  const flow = createFlowPoints(wasmFlow(engine, SLOT), {
    count: options.compact ? 1_800 : 4_500,
    seed: 23,
    pointSize: options.compact ? 2.2 : 2,
    opacity: 0.55,
    warmupSteps: 60,
    pixelRatio: options.pixelRatio,
  })
  const group = new Group()
  group.add(flow.object)
  group.position.z = DEPTH

  let lastScroll = window.scrollY
  let warp = 0
  let spin = 0

  const place = (scrollY: number) => {
    group.rotation.set(-0.35 + scrollY * SCROLL_TILT, spin, scrollY * SCROLL_TILT * 0.4)
    group.position.y = Math.sin(scrollY * SCROLL_SHIFT) * 0.6
  }

  return {
    object: group,
    setFrame(width, height, cameraZ, fov) {
      const halfHeight = (cameraZ - DEPTH) * Math.tan(MathUtils.degToRad(fov / 2))
      const halfWidth = halfHeight * (width / Math.max(height, 1))
      group.scale.setScalar((Math.max(halfWidth, halfHeight) / BOUND) * COVER)
    },
    step(dt, scrollY) {
      const velocity = dt > 0 ? Math.abs(scrollY - lastScroll) / dt : 0
      lastScroll = scrollY
      warp += (Math.min(MAX_WARP, velocity * WARP_GAIN) - warp) * Math.min(1, dt * 5)
      spin += dt * SPIN * (1 + warp)
      flow.step(dt * (1 + warp), 0, 0, 0)
    },
    place,
    applyTheme() {
      flow.applyTheme()
    },
    dispose() {
      flow.dispose()
    },
  }
}
