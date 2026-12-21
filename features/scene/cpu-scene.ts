import type { Engine } from '@/shared/engine/engine'
import { wasmFlow, type FlowSource } from '@/shared/engine/flow-source'
import { cssRgb, isDarkTheme, observeTheme } from '@/shared/lib/css-color'
import type { SiteScene } from './site-scene'

interface CpuSceneOptions {
  engine: Engine
  animate: boolean
  compact: boolean
}

interface Layer {
  source: FlowSource
  slot: number
  size: number
  opacity: number
  warmup: number
}

const FOV = 38
const CAMERA_Z = 10
const BOUND = 1.75
const PIXEL_BUDGET = 1_600_000
const MIN_FRAME_MS = 1000 / 60
const MAX_FRAME_MS = 1000 / 30
const MAX_DT = 0.05
const POINTER_FORCE = 0.55
const DRIFT_DEPTH = -3
const DRIFT_COVER = 1.3
const SCROLL_TILT = 0.00028
const SCROLL_SHIFT = 0.0009
const WARP_GAIN = 0.0035
const MAX_WARP = 4
const SPIN = 0.035
const WARMUP_PER_FRAME = 12
const SLOW_FRAME_MS = 20
const QUALITY_STEP = 0.8
const MIN_QUALITY = 0.45
const START_QUALITY = 0.6
const FAST_FRAME_MS = 7
const FAST_FRAMES_TO_UPGRADE = 60
const LIGHT_OPACITY = 1.35
const BLOOM = [
  { divisor: 4, alpha: 0.35 },
  { divisor: 10, alpha: 0.45 },
]

const TAN_HALF_FOV = Math.tan(((FOV / 2) * Math.PI) / 180)

function encodeSrgb(channel: number) {
  const linear = channel / 255
  const encoded = linear <= 0.0031308 ? linear * 12.92 : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055
  return Math.round(encoded * 255)
}

function packRgb([r, g, b]: [number, number, number]) {
  return r | (g << 8) | (b << 16)
}

function createLayer(engine: Engine, slot: number, count: number, seed: number, warmup: number, size: number, opacity: number): Layer {
  const source = wasmFlow(engine, slot)
  source.init(count, seed)
  return { source, slot, size, opacity, warmup }
}

export function createCpuScene(canvas: HTMLCanvasElement, options: CpuSceneOptions): SiteScene | null {
  const context = canvas.getContext('2d')
  const frame = document.createElement('canvas')
  const frameContext = frame.getContext('2d')
  if (!context || !frameContext) {
    return null
  }
  const view: CanvasRenderingContext2D = context
  const staging: CanvasRenderingContext2D = frameContext
  const glows = BLOOM.flatMap((pass) => {
    const surface = document.createElement('canvas')
    const surfaceContext = surface.getContext('2d')
    return surfaceContext ? [{ ...pass, surface, context: surfaceContext }] : []
  })

  const exports = options.engine.exports
  const compact = options.compact
  const hero = createLayer(options.engine, 0, compact ? 6000 : 14000, 7, 90, compact ? 3.2 : 3, 1)
  const drift = createLayer(options.engine, 1, compact ? 1800 : 4500, 23, 60, compact ? 2.2 : 2, 0.55)
  const heroStage = Array.from(document.querySelectorAll<HTMLElement>('[data-scene-stage="hero"]')).find(
    (element) => element.getClientRects().length > 0,
  )

  let width = 0
  let height = 0
  let ratio = 1
  let quality = START_QUALITY
  let fastFrames = 0
  let ready = false
  let image: ImageData | null = null
  let theme = { near: 0, far: 0, dark: true, backdrop: '' }
  let animate = options.animate
  let handle = 0
  let last = 0
  let frameBudget = MIN_FRAME_MS
  let elapsed = 0
  let spin = 0
  let warp = 0
  let lastScroll = window.scrollY
  const pointer = { ndcX: 0, ndcY: 0, active: 0, target: 0 }

  function applyTheme() {
    const dark = isDarkTheme()
    theme = {
      near: packRgb(cssRgb('--primary', '#2dd4bf')),
      far: packRgb(cssRgb(dark ? '--muted-foreground' : '--foreground', '#64748b')),
      dark,
      backdrop: `rgb(${cssRgb('--background', '#0b0f14').map(encodeSrgb).join(',')})`,
    }
  }

  function effects() {
    return theme.dark && animate && !compact
  }

  function resize() {
    const cssWidth = Math.max(window.innerWidth, 1)
    const cssHeight = Math.max(window.innerHeight, 1)
    const preferred = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.75)
    const budget = Math.min(PIXEL_BUDGET, exports.raster_max_pixels())
    ratio = Math.min(preferred, Math.sqrt(budget / (cssWidth * cssHeight))) * quality
    width = Math.max(1, Math.round(cssWidth * ratio))
    height = Math.max(1, Math.round(cssHeight * ratio))
    ready = exports.raster_resize(width, height) === 1
    canvas.width = frame.width = width
    canvas.height = frame.height = height
    for (const glow of glows) {
      glow.surface.width = Math.max(1, Math.round(width / glow.divisor))
      glow.surface.height = Math.max(1, Math.round(height / glow.divisor))
    }
    image = null
  }

  function place(rotation: [number, number, number], scale: number, position: [number, number, number]) {
    const [a, b] = [Math.cos(rotation[0]), Math.sin(rotation[0])]
    const [c, d] = [Math.cos(rotation[1]), Math.sin(rotation[1])]
    const [e, f] = [Math.cos(rotation[2]), Math.sin(rotation[2])]
    const matrix = [
      c * e, -c * f, d,
      a * f + b * e * d, a * e - b * f * d, -b * c,
      b * f - a * e * d, b * e + a * f * d, a * c,
    ].map((value) => value * scale)
    const t = new Float32Array(exports.memory.buffer, exports.raster_transform(), 16)
    t.set([...matrix, ...position, width / 2, height / 2, height / 2 / TAN_HALF_FOV, CAMERA_Z])
  }

  function draw(layer: Layer, fade: number) {
    const opacity = layer.opacity * fade * (theme.dark ? 1 : LIGHT_OPACITY)
    exports.raster_draw(layer.slot, theme.near, theme.far, opacity, layer.size * ratio, theme.dark ? 1 : 0)
  }

  function heroAnchor() {
    const rect = heroStage?.getBoundingClientRect()
    const viewHeight = window.innerHeight
    if (!rect || rect.width === 0 || rect.bottom < 0 || rect.top > viewHeight) {
      return null
    }
    const unit = (2 * CAMERA_Z * TAN_HALF_FOV) / Math.max(viewHeight, 1)
    const shown = Math.max(0, Math.min(rect.bottom, viewHeight) - Math.max(rect.top, 0))
    const basis = compact ? rect.width : rect.height
    return {
      fade: Math.min(1, Math.max(0, (shown / Math.min(rect.height, viewHeight)) * 1.35)),
      x: (rect.left + rect.width * (compact ? 0.5 : 0.64) - window.innerWidth / 2) * unit,
      y: -(rect.top + rect.height / 2 - viewHeight / 2) * unit,
      scale: (((basis / 2) * unit) / BOUND) * (compact ? 1.7 : 1.3),
    }
  }

  function bloom() {
    view.globalCompositeOperation = 'lighter'
    let source: HTMLCanvasElement = frame
    for (const glow of glows) {
      glow.context.clearRect(0, 0, glow.surface.width, glow.surface.height)
      glow.context.drawImage(source, 0, 0, glow.surface.width, glow.surface.height)
      source = glow.surface
      view.globalAlpha = glow.alpha
      view.drawImage(glow.surface, 0, 0, width, height)
    }
    view.globalAlpha = 1
    view.globalCompositeOperation = 'source-over'
  }

  function warm(layer: Layer) {
    const steps = Math.min(layer.warmup, WARMUP_PER_FRAME)
    for (let step = 0; step < steps; step++) {
      layer.source.step(1 / 60, 0, 0, 0)
    }
    layer.warmup -= steps
    return layer.warmup === 0
  }

  function render(dt: number): boolean {
    if (!ready) return false
    if (!warm(drift) || !warm(hero)) {
      return animate ? false : render(dt)
    }
    elapsed += dt
    pointer.active += (pointer.target - pointer.active) * Math.min(1, dt * 4)
    const scroll = window.scrollY
    const velocity = dt > 0 ? Math.abs(scroll - lastScroll) / dt : 0
    lastScroll = scroll
    warp += (Math.min(MAX_WARP, velocity * WARP_GAIN) - warp) * Math.min(1, dt * 5)
    spin += dt * SPIN * (1 + warp)
    drift.source.step(dt * (1 + warp), 0, 0, 0)

    const anchor = heroAnchor()
    const aspect = width / Math.max(height, 1)
    exports.raster_clear()

    const driftHalfHeight = (CAMERA_Z - DRIFT_DEPTH) * TAN_HALF_FOV
    place(
      [-0.35 + scroll * SCROLL_TILT, spin, scroll * SCROLL_TILT * 0.4],
      (Math.max(driftHalfHeight * aspect, driftHalfHeight) / BOUND) * DRIFT_COVER,
      [0, Math.sin(scroll * SCROLL_SHIFT) * 0.6, DRIFT_DEPTH],
    )
    draw(drift, 1)

    if (anchor) {
      const halfHeight = CAMERA_Z * TAN_HALF_FOV
      const pointerX = (pointer.ndcX * halfHeight * aspect - anchor.x) / anchor.scale
      const pointerY = (pointer.ndcY * halfHeight - anchor.y) / anchor.scale
      hero.source.step(dt, pointerX, pointerY, POINTER_FORCE * pointer.active)
      place(
        [-0.22 + pointer.active * pointer.ndcY * 0.05, Math.sin(elapsed * 0.12) * 0.3, 0],
        anchor.scale,
        [anchor.x, anchor.y, 0],
      )
      draw(hero, anchor.fade)
    }

    exports.raster_finish()
    if (!image || image.data.buffer !== exports.memory.buffer) {
      const pixels = new Uint8ClampedArray(exports.memory.buffer, exports.raster_pixels(), width * height * 4)
      image = new ImageData(pixels, width, height)
    }
    staging.putImageData(image, 0, 0)
    if (effects()) {
      view.fillStyle = theme.backdrop
      view.fillRect(0, 0, width, height)
      view.drawImage(frame, 0, 0)
      bloom()
    } else {
      view.clearRect(0, 0, width, height)
      view.drawImage(frame, 0, 0)
    }
    return true
  }

  function tick(now: number) {
    handle = requestAnimationFrame(tick)
    if (last !== 0 && now - last < frameBudget - 1) {
      return
    }
    const dt = last === 0 ? MIN_FRAME_MS / 1000 : Math.min((now - last) / 1000, MAX_DT)
    last = now
    const started = performance.now()
    if (!render(dt)) {
      return
    }
    const cost = performance.now() - started
    if (cost > SLOW_FRAME_MS && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality * QUALITY_STEP)
      fastFrames = 0
      resize()
    } else if (cost < FAST_FRAME_MS && quality < 1 && ++fastFrames >= FAST_FRAMES_TO_UPGRADE) {
      quality = Math.min(1, quality / QUALITY_STEP)
      fastFrames = 0
      resize()
    }
    frameBudget = Math.min(MAX_FRAME_MS, Math.max(MIN_FRAME_MS, frameBudget * 0.9 + cost * 2 * 0.1))
  }

  function start() {
    cancelAnimationFrame(handle)
    last = 0
    if (animate) {
      handle = requestAnimationFrame(tick)
      return
    }
    render(MIN_FRAME_MS / 1000)
  }

  function onResize() {
    resize()
    if (!animate) start()
  }

  function onPointer(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return
    pointer.ndcX = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1
    pointer.ndcY = -((event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1)
    pointer.target = 1
  }

  function onLeave() {
    pointer.target = 0
  }

  applyTheme()
  resize()
  const stopTheme = observeTheme(() => {
    applyTheme()
    if (!animate) start()
  })
  window.addEventListener('resize', onResize)
  window.addEventListener('pointermove', onPointer, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  start()

  return {
    setAnimate(next) {
      if (next === animate) return
      animate = next
      start()
    },
    dispose() {
      cancelAnimationFrame(handle)
      stopTheme()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      view.clearRect(0, 0, canvas.width, canvas.height)
    },
  }
}
