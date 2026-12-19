import {
  BufferAttribute,
  BufferGeometry,
  Points,
  Raycaster,
  ShaderMaterial,
  Vector2,
  Vector3,
  type PerspectiveCamera,
  type Scene,
} from 'three'
import { themeColor } from '@/shared/three/theme-colors'

export interface PointHit {
  index: number
  x: number
  y: number
  z: number
  screenX: number
  screenY: number
}

export interface PointPicker {
  setPoints(points: Float32Array): void
  setEnabled(enabled: boolean): void
  clear(): void
  applyTheme(): void
  dispose(): void
}

interface PointPickerOptions {
  canvas: HTMLCanvasElement
  scene: Scene
  camera: PerspectiveCamera
  requestRender: () => void
  onChange: (hit: PointHit | null) => void
}

const THRESHOLD = 0.04
const MARKER_SIZE = 24
const TAP_SLOP = 8
const TAP_MS = 450

const vertexShader = `
uniform float uSize;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize;
}
`

const fragmentShader = `
uniform vec3 uColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float ring = smoothstep(0.62, 0.72, d) * (1.0 - smoothstep(0.88, 1.0, d));
  float core = 1.0 - smoothstep(0.0, 0.3, d);
  gl_FragColor = vec4(uColor, max(ring, core));
  #include <colorspace_fragment>
}
`

export function createPointPicker(options: PointPickerOptions): PointPicker {
  const { canvas, scene, camera } = options
  const raycaster = new Raycaster()
  raycaster.params.Points.threshold = THRESHOLD
  const ndc = new Vector2()
  const projected = new Vector3()

  let cloud: Points | null = null
  let positions: Float32Array = new Float32Array(0)
  let enabled = false
  let active = -1
  let frame = 0
  let queued: { x: number; y: number } | null = null
  let tap: { id: number; x: number; y: number; time: number } | null = null

  const markerGeometry = new BufferGeometry()
  markerGeometry.setAttribute('position', new BufferAttribute(new Float32Array(3), 3))
  const markerMaterial = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uSize: { value: MARKER_SIZE * Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: themeColor('--foreground', '#e2e8f0') },
    },
  })
  const marker = new Points(markerGeometry, markerMaterial)
  marker.frustumCulled = false
  marker.renderOrder = 2
  marker.visible = false
  scene.add(marker)

  const commit = (index: number) => {
    if (index === active) {
      return
    }
    active = index
    if (index < 0) {
      marker.visible = false
      options.requestRender()
      options.onChange(null)
      return
    }
    const x = positions[index * 3]
    const y = positions[index * 3 + 1]
    const z = positions[index * 3 + 2]
    const attribute = markerGeometry.getAttribute('position') as BufferAttribute
    attribute.setXYZ(0, x, y, z)
    attribute.needsUpdate = true
    marker.visible = true
    options.requestRender()
    const rect = canvas.getBoundingClientRect()
    projected.set(x, y, z).project(camera)
    options.onChange({
      index,
      x,
      y,
      z,
      screenX: (projected.x * 0.5 + 0.5) * rect.width,
      screenY: (-projected.y * 0.5 + 0.5) * rect.height,
    })
  }

  const pick = (clientX: number, clientY: number) => {
    if (!enabled || !cloud) {
      return
    }
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) {
      return
    }
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    camera.updateMatrixWorld()
    raycaster.setFromCamera(ndc, camera)
    let best = -1
    let bestDistance = Infinity
    for (const hit of raycaster.intersectObject(cloud)) {
      const distance = hit.distanceToRay ?? Infinity
      if (hit.index !== undefined && distance < bestDistance) {
        best = hit.index
        bestDistance = distance
      }
    }
    commit(best)
  }

  const schedule = (x: number, y: number) => {
    queued = { x, y }
    if (frame !== 0) {
      return
    }
    frame = requestAnimationFrame(() => {
      frame = 0
      const target = queued
      queued = null
      if (target) {
        pick(target.x, target.y)
      }
    })
  }

  const clear = () => {
    queued = null
    commit(-1)
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') {
      return
    }
    if (event.buttons !== 0) {
      clear()
      return
    }
    schedule(event.clientX, event.clientY)
  }

  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'touch') {
      tap = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() }
      return
    }
    clear()
  }

  const onUp = (event: PointerEvent) => {
    const start = tap
    tap = null
    if (!start || start.id !== event.pointerId) {
      return
    }
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (moved < TAP_SLOP && performance.now() - start.time < TAP_MS) {
      schedule(event.clientX, event.clientY)
    }
  }

  const onCancel = () => {
    tap = null
    clear()
  }

  const onLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      clear()
    }
  }

  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)
  canvas.addEventListener('pointerleave', onLeave)

  return {
    setPoints(points) {
      clear()
      cloud?.geometry.dispose()
      positions = points
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(points, 3))
      cloud = new Points(geometry)
    },
    setEnabled(next) {
      enabled = next
      if (!next) {
        clear()
      }
    },
    clear,
    applyTheme() {
      markerMaterial.uniforms.uColor.value = themeColor('--foreground', '#e2e8f0')
    },
    dispose() {
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      canvas.removeEventListener('pointerleave', onLeave)
      scene.remove(marker)
      cloud?.geometry.dispose()
      markerGeometry.dispose()
      markerMaterial.dispose()
    },
  }
}
