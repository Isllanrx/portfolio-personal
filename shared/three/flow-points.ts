import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  NormalBlending,
  Points,
  ShaderMaterial,
} from 'three'
import type { FlowSource } from '@/shared/engine/flow-source'
import { isDarkTheme, themeColor } from './theme-colors'

export interface FlowPointsOptions {
  count: number
  seed: number
  pointSize: number
  opacity: number
  warmupSteps: number
  pixelRatio: number
}

export interface FlowPoints {
  readonly object: Points
  count(): number
  step(dt: number, pointerX: number, pointerY: number, pointerForce: number): number
  setSource(source: FlowSource): void
  setCount(count: number): void
  setPixelRatio(ratio: number): void
  setFade(fade: number): void
  applyTheme(): void
  dispose(): void
}

const BOUND = 1.75

const vertexShader = `
uniform float uSize;
uniform float uPixelRatio;
varying float vDepth;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * uPixelRatio * (4.0 / -mvPosition.z);
  vDepth = clamp((position.z + ${BOUND.toFixed(2)}) / ${(BOUND * 2).toFixed(2)}, 0.0, 1.0);
}
`

const fragmentShader = `
uniform vec3 uNear;
uniform vec3 uFar;
uniform float uOpacity;
uniform float uFade;
varying float vDepth;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float distanceSq = dot(offset, offset);
  if (distanceSq > 0.25) discard;
  float falloff = smoothstep(0.25, 0.02, distanceSq);
  gl_FragColor = vec4(mix(uFar, uNear, vDepth), falloff * uOpacity * uFade * mix(0.28, 1.0, vDepth));
  #include <colorspace_fragment>
}
`

export function createFlowPoints(initial: FlowSource, options: FlowPointsOptions): FlowPoints {
  let source = initial
  let count = Math.min(options.count, source.max)

  const geometry = new BufferGeometry()
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uSize: { value: options.pointSize },
      uPixelRatio: { value: options.pixelRatio },
      uOpacity: { value: options.opacity },
      uFade: { value: 1 },
      uNear: { value: themeColor('--primary', '#2dd4bf') },
      uFar: { value: themeColor('--muted-foreground', '#64748b') },
    },
  })
  const object = new Points(geometry, material)
  object.frustumCulled = false

  const bind = () => {
    const attribute = new BufferAttribute(source.positions(), 3)
    attribute.setUsage(DynamicDrawUsage)
    geometry.setAttribute('position', attribute)
    geometry.setDrawRange(0, count)
  }

  const upload = () => {
    const array = source.positions()
    const attribute = geometry.getAttribute('position') as BufferAttribute
    if (attribute.array !== array) {
      bind()
      return
    }
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, count * 3)
    attribute.needsUpdate = true
  }

  const prime = () => {
    source.init(count, options.seed)
    for (let i = 0; i < options.warmupSteps; i++) {
      source.step(1 / 60, 0, 0, 0)
    }
    bind()
  }

  const applyTheme = () => {
    const dark = isDarkTheme()
    material.blending = dark ? AdditiveBlending : NormalBlending
    material.uniforms.uNear.value = themeColor('--primary', '#2dd4bf')
    material.uniforms.uFar.value = themeColor(dark ? '--muted-foreground' : '--foreground', '#64748b')
    material.uniforms.uOpacity.value = dark ? options.opacity : options.opacity * 1.35
    material.needsUpdate = true
  }

  applyTheme()
  prime()

  return {
    object,
    count: () => count,
    step(dt, pointerX, pointerY, pointerForce) {
      const started = performance.now()
      source.step(dt, pointerX, pointerY, pointerForce)
      const elapsed = performance.now() - started
      upload()
      return elapsed
    },
    setSource(next) {
      source = next
      count = Math.min(count, source.max)
      prime()
    },
    setCount(next) {
      count = Math.min(next, source.max)
      source.setCount(count)
      bind()
    },
    setPixelRatio(ratio) {
      material.uniforms.uPixelRatio.value = ratio
    },
    setFade(fade) {
      material.uniforms.uFade.value = fade
    },
    applyTheme,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
