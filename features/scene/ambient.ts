import { AdditiveBlending, BufferAttribute, BufferGeometry, NormalBlending, Points, ShaderMaterial, Vector2 } from 'three'
import { isDarkTheme, themeColor } from '@/shared/three/theme-colors'
import type { Viewport } from './anchor'

export interface Ambient {
  readonly object: Points
  setViewport(viewport: Viewport, cameraZ: number): void
  update(time: number, scrollY: number): void
  applyTheme(): void
  dispose(): void
}

const NEAR_Z = 2.5
const FAR_Z = -9

const vertexShader = `
attribute vec4 aSeed;
uniform vec2 uHalf;
uniform float uScroll;
uniform float uUnit;
uniform float uTime;
uniform float uPixelRatio;
uniform float uCameraZ;
varying float vAlpha;
varying float vDepth;
void main() {
  float z = mix(${FAR_Z.toFixed(1)}, ${NEAR_Z.toFixed(1)}, aSeed.z);
  float spread = (uCameraZ - z) / uCameraZ;
  vec2 extent = uHalf * spread * 1.15;
  float parallax = 0.12 + aSeed.z * 0.55;
  float y = aSeed.y * extent.y + uScroll * uUnit * parallax + sin(uTime * 0.05 + aSeed.w * 6.2831) * 0.08;
  y = mod(y + extent.y, extent.y * 2.0) - extent.y;
  float x = aSeed.x * extent.x + cos(uTime * 0.04 + aSeed.w * 6.2831) * 0.06;
  vec4 mvPosition = modelViewMatrix * vec4(x, y, z, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = (1.1 + aSeed.z * 1.9) * uPixelRatio * (uCameraZ / -mvPosition.z);
  vDepth = aSeed.z;
  vAlpha = 0.55 + 0.45 * sin(uTime * (0.4 + aSeed.w) + aSeed.w * 12.0);
}
`

const fragmentShader = `
uniform vec3 uNear;
uniform vec3 uFar;
uniform float uOpacity;
varying float vAlpha;
varying float vDepth;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float distanceSq = dot(offset, offset);
  if (distanceSq > 0.25) discard;
  float falloff = smoothstep(0.25, 0.0, distanceSq);
  gl_FragColor = vec4(mix(uFar, uNear, vDepth), falloff * vAlpha * uOpacity * mix(0.25, 1.0, vDepth));
  #include <colorspace_fragment>
}
`

export function createAmbient(count: number, pixelRatio: number): Ambient {
  const seeds = new Float32Array(count * 4)
  let state = 0x2545f491
  const next = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4_294_967_296
  }
  for (let index = 0; index < count; index++) {
    seeds[index * 4] = next() * 2 - 1
    seeds[index * 4 + 1] = next() * 2 - 1
    seeds[index * 4 + 2] = next() ** 1.6
    seeds[index * 4 + 3] = next()
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4))
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))

  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uHalf: { value: new Vector2(1, 1) },
      uScroll: { value: 0 },
      uUnit: { value: 0.01 },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uCameraZ: { value: 10 },
      uOpacity: { value: 0.5 },
      uNear: { value: themeColor('--primary', '#2dd4bf') },
      uFar: { value: themeColor('--muted-foreground', '#64748b') },
    },
  })

  const object = new Points(geometry, material)
  object.frustumCulled = false
  object.renderOrder = -1

  const applyTheme = () => {
    const dark = isDarkTheme()
    material.blending = dark ? AdditiveBlending : NormalBlending
    material.uniforms.uNear.value = themeColor('--primary', '#2dd4bf')
    material.uniforms.uFar.value = themeColor(dark ? '--muted-foreground' : '--foreground', '#64748b')
    material.uniforms.uOpacity.value = dark ? 0.55 : 0.4
    material.needsUpdate = true
  }
  applyTheme()

  return {
    object,
    setViewport(viewport, cameraZ) {
      const halfHeight = (viewport.height / 2) * viewport.unit
      material.uniforms.uHalf.value.set((viewport.width / 2) * viewport.unit, halfHeight)
      material.uniforms.uUnit.value = viewport.unit
      material.uniforms.uCameraZ.value = cameraZ
    },
    update(time, scrollY) {
      material.uniforms.uTime.value = time
      material.uniforms.uScroll.value = scrollY
    },
    applyTheme,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
