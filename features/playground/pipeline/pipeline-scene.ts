import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  NormalBlending,
  Points,
  ShaderMaterial,
  Spherical,
  Vector3,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createEffects } from '@/shared/three/effects'
import { createStage } from '@/shared/three/stage'
import { isDarkTheme, observeTheme, themeColor } from '@/shared/three/theme-colors'
import {
  fragmentShader,
  shadowFragmentShader,
  shadowVertexShader,
  vertexShader,
} from '@/features/playground/pipeline/pipeline-shaders'
import { createChartFrame, type AxisSpec } from '@/features/playground/pipeline/chart-frame'
import { createPointPicker, type PointHit } from '@/features/playground/pipeline/point-picker'
import {
  CAMERA,
  FOV,
  PERSPECTIVE,
  VIEWS,
  easeOutExpo,
  framedDistance,
  lens,
  shortestTurn,
  type ChartView,
} from '@/features/playground/pipeline/chart-views'

export type { ChartView }

export interface PipelineScene {
  show(points: Float32Array, rejected: number): void
  setAxes(axes: readonly AxisSpec[]): void
  setView(view: ChartView): void
  clearInspection(): void
  dispose(): void
}

interface PipelineSceneOptions {
  animate: boolean
  overlay: HTMLElement
  onInspect?: (hit: PointHit | null) => void
  onViewChange?: (view: ChartView | null) => void
}

const MAX_REJECTED = 2_500
const MORPH_MS = 1_900
const INTRO_MS = 1_600
const VIEW_MS = 900
const INTRO_RADIUS = 1.75
const INTRO_POLAR = 1.45
const INTRO_SWEEP = 1.3
const BLOOM = { strength: 0.55, radius: 0.4, threshold: 0.22 }
const SCATTER = 1.7
const REFERENCE_POINTS = 6_000
const POINT_SIZE = 4.4
const FAR = 400

function scatter(target: Float32Array, offset: number, count: number, seed: number) {
  let state = seed >>> 0
  const next = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return ((state >>> 0) / 4_294_967_296) * 2 - 1
  }
  for (let index = 0; index < count; index++) {
    const base = (offset + index) * 3
    target[base] = next() * SCATTER
    target[base + 1] = next() * SCATTER
    target[base + 2] = next() * SCATTER
  }
}

export function createPipelineScene(canvas: HTMLCanvasElement, options: PipelineSceneOptions): PipelineScene {
  let morphStart = 0
  let morphing = false
  let current: Float32Array | null = null
  let width = 1
  let height = 1
  let fittedAspect = 0
  let shownWidth = 0
  let shownHeight = 0
  let composing = false
  let flightStart = 0
  let flightMs = INTRO_MS
  let flying = false
  let fovFrom = FOV
  let fovTo = FOV
  let introPlayed = false
  let autoRotateWanted = options.animate
  let density = 1
  const flightFrom = new Spherical()
  const flightTo = new Spherical()
  const flightNow = new Spherical()
  const focus = new Vector3()

  const uniforms = {
    uProgress: { value: 0 },
    uSize: { value: POINT_SIZE },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  }
  const geometry = new BufferGeometry()
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...uniforms,
      uOpacity: { value: 0.9 },
      uLow: { value: themeColor('--muted-foreground', '#64748b') },
      uHigh: { value: themeColor('--primary', '#2dd4bf') },
      uReject: { value: themeColor('--destructive', '#ef4444') },
    },
  })
  const shadowMaterial = new ShaderMaterial({
    vertexShader: shadowVertexShader,
    fragmentShader: shadowFragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms: { ...uniforms, uOpacity: { value: 0.2 }, uColor: { value: themeColor('--primary', '#2dd4bf') } },
  })
  const cloud = new Points(geometry, material)
  cloud.frustumCulled = false
  cloud.renderOrder = 1
  const shadow = new Points(geometry, shadowMaterial)
  shadow.frustumCulled = false
  const frame = createChartFrame(options.overlay)

  const fitCamera = () => {
    const aspect = width / height
    if (aspect === fittedAspect) {
      return
    }
    fittedAspect = aspect
    const distance = framedDistance(aspect) * lens(stage.camera.fov)
    if (!flying) {
      stage.camera.position.setLength(distance)
    }
    controls.minDistance = distance * 0.75
    controls.maxDistance = distance * 2
    controls.update()
  }

  const placeOverlay = () => {
    if (width !== shownWidth || height !== shownHeight) {
      shownWidth = width
      shownHeight = height
      picker.clear()
    }
    fitCamera()
    frame.update(stage.camera, width, height)
  }

  const stage = createStage(canvas, {
    fov: 34,
    cameraZ: CAMERA.z,
    maxPixelRatio: 2,
    animate: options.animate,
    onResize(nextWidth, nextHeight) {
      width = nextWidth
      height = nextHeight
    },
    onRender: placeOverlay,
    onFrame() {
      const now = performance.now()
      if (flying) {
        stepFlight((now - flightStart) / flightMs)
      }
      controls.update()
      if (morphing) {
        const progress = Math.min(1, (now - morphStart) / MORPH_MS)
        material.uniforms.uProgress.value = progress
        morphing = progress < 1
        if (!morphing) {
          picker.setEnabled(true)
        }
      }
    },
  })
  stage.camera.position.copy(CAMERA)
  stage.camera.lookAt(0, 0, 0)
  stage.camera.far = FAR
  stage.camera.updateProjectionMatrix()

  const controls = new OrbitControls(stage.camera, canvas)
  controls.enableDamping = options.animate
  controls.dampingFactor = 0.08
  controls.enablePan = false
  controls.rotateSpeed = 0.6
  controls.autoRotate = options.animate
  controls.autoRotateSpeed = 0.45
  controls.addEventListener('start', () => {
    autoRotateWanted = false
    controls.autoRotate = false
    picker.clear()
    options.onViewChange?.(null)
  })
  controls.addEventListener('change', () => {
    picker.clear()
    stage.requestRender()
  })

  const picker = createPointPicker({
    canvas,
    scene: stage.scene,
    camera: stage.camera,
    requestRender: stage.requestRender,
    onChange(hit) {
      controls.autoRotate = autoRotateWanted && hit === null && !flying
      frame.setFocus(hit ? focus.set(hit.x, hit.y, hit.z) : null)
      options.onInspect?.(hit)
    },
  })

  const stepFlight = (progress: number) => {
    const clamped = Math.min(1, Math.max(0, progress))
    const eased = easeOutExpo(clamped)
    const fov = fovFrom + (fovTo - fovFrom) * eased
    const base = flightFrom.radius + (flightTo.radius - flightFrom.radius) * eased
    flightNow.radius = base * lens(fov)
    stage.camera.fov = fov
    stage.camera.updateProjectionMatrix()
    flightNow.phi = flightFrom.phi + (flightTo.phi - flightFrom.phi) * eased
    flightNow.theta = flightFrom.theta + (flightTo.theta - flightFrom.theta) * eased
    stage.camera.position.setFromSpherical(flightNow)
    stage.camera.lookAt(0, 0, 0)
    if (clamped >= 1) {
      flying = false
      fittedAspect = 0
      controls.enabled = true
      controls.autoRotate = autoRotateWanted
    }
  }

  const fly = (phi: number, theta: number, fov: number, from: Spherical, ms: number) => {
    fovFrom = stage.camera.fov
    fovTo = fov
    flightFrom.copy(from)
    flightFrom.radius /= lens(fovFrom)
    flightTo.set(framedDistance(width / height), phi, shortestTurn(from.theta, theta))
    picker.clear()
    if (!options.animate) {
      stepFlight(1)
      controls.update()
      stage.requestRender()
      return
    }
    flying = true
    flightMs = ms
    flightStart = performance.now()
    controls.enabled = false
    controls.autoRotate = false
    stepFlight(0)
    stage.requestRender()
  }

  const beginIntro = () => {
    introPlayed = true
    const radius = framedDistance(width / height)
    fly(PERSPECTIVE.phi, PERSPECTIVE.theta, FOV, new Spherical(radius * INTRO_RADIUS, INTRO_POLAR, PERSPECTIVE.theta - INTRO_SWEEP), INTRO_MS)
  }

  const syncEffects = (dark: boolean) => {
    if (dark === composing) {
      return
    }
    if (!dark) {
      stage.setPipeline(null)
      composing = false
      return
    }
    try {
      stage.setPipeline(
        createEffects(stage.renderer, stage.scene, stage.camera, {
          background: themeColor('--background', '#0b0f14'),
          bloom: BLOOM,
        }),
      )
      composing = true
    } catch {
      stage.setPipeline(null)
      composing = false
    }
  }

  const applyTheme = () => {
    const dark = isDarkTheme()
    syncEffects(dark)
    material.blending = dark ? AdditiveBlending : NormalBlending
    material.uniforms.uLow.value = themeColor(dark ? '--muted-foreground' : '--foreground', '#64748b')
    material.uniforms.uHigh.value = themeColor('--primary', '#2dd4bf')
    material.uniforms.uReject.value = themeColor('--destructive', '#ef4444')
    material.uniforms.uOpacity.value = (composing ? 0.6 : dark ? 0.85 : 0.75) * density
    shadowMaterial.uniforms.uColor.value = themeColor(dark ? '--primary' : '--foreground', '#2dd4bf')
    shadowMaterial.uniforms.uOpacity.value = (dark ? 0.22 : 0.12) * density
    picker.applyTheme()
    frame.applyTheme(dark)
    material.needsUpdate = true
  }

  stage.scene.add(frame.group, shadow, cloud)
  applyTheme()

  const stopTheme = observeTheme(() => {
    applyTheme()
    stage.requestRender()
  })

  return {
    show(points, rejected) {
      const valid = points.length / 3
      const dropped = Math.min(rejected, MAX_REJECTED)
      const ratio = REFERENCE_POINTS / Math.max(valid, 1)
      density = Math.min(1, Math.max(0.14, ratio ** 0.8))
      uniforms.uSize.value = POINT_SIZE * Math.min(1, Math.max(0.62, ratio ** 0.25))
      applyTheme()
      const total = valid + dropped
      const positions = new Float32Array(total * 3)
      const starts = new Float32Array(total * 3)
      const delays = new Float32Array(total)
      const flags = new Float32Array(total)

      positions.set(points)
      if (current && current.length === points.length) {
        starts.set(current)
      } else {
        scatter(starts, 0, valid, 0x9e3779b9)
      }
      scatter(starts, valid, dropped, 0x85ebca6b)
      scatter(positions, valid, dropped, 0x85ebca6b)

      for (let index = 0; index < total; index++) {
        const height01 = index < valid ? points[index * 3 + 1] * 0.5 + 0.5 : 0
        delays[index] = 0.08 + height01 * 0.18 + ((index * 2654435761) % 1000) / 1000 * 0.09
        flags[index] = index < valid ? 0 : 1
      }

      geometry.setAttribute('position', new BufferAttribute(positions, 3))
      geometry.setAttribute('aStart', new BufferAttribute(starts, 3))
      geometry.setAttribute('aDelay', new BufferAttribute(delays, 1))
      geometry.setAttribute('aRejected', new BufferAttribute(flags, 1))
      geometry.setDrawRange(0, total)
      current = points.slice()
      picker.setPoints(current)

      if (options.animate) {
        uniforms.uProgress.value = 0
        morphStart = performance.now()
        morphing = true
        picker.setEnabled(false)
        if (!introPlayed) {
          beginIntro()
        }
      } else {
        uniforms.uProgress.value = 1
        picker.setEnabled(true)
      }
      stage.requestRender()
    },
    setAxes(axes) {
      frame.setAxes(axes)
      stage.requestRender()
    },
    setView(view) {
      autoRotateWanted = false
      const [phi, theta, fov] = VIEWS[view]
      fly(phi, theta, fov, new Spherical().setFromVector3(stage.camera.position), VIEW_MS)
      options.onViewChange?.(view)
    },
    clearInspection() {
      picker.clear()
    },
    dispose() {
      stopTheme()
      picker.dispose()
      controls.dispose()
      stage.dispose()
      frame.dispose()
      geometry.dispose()
      material.dispose()
      shadowMaterial.dispose()
    },
  }
}
