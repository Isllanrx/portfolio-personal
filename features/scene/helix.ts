import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  LineBasicMaterial,
  NormalBlending,
  Points,
  ShaderMaterial,
} from 'three'
import { isDarkTheme, themeColor } from '@/shared/three/theme-colors'

const TURNS = 1.35
const RADIUS = 0.5
const SPINE_SAMPLES = 160

const curve = `
uniform float uTurns;
uniform float uRadius;
vec3 helix(float t) {
  float angle = t * uTurns * 6.28318;
  return vec3(cos(angle) * uRadius, 1.0 - 2.0 * t, sin(angle) * uRadius);
}
`

const streamVertex = `
attribute vec2 aSeed;
uniform float uTime;
uniform float uReveal;
uniform float uSize;
uniform float uPixelRatio;
uniform float uCameraZ;
varying float vAlpha;
${curve}
void main() {
  float t = fract(aSeed.x - uTime * (0.025 + aSeed.y * 0.02));
  float visible = step(t, uReveal);
  vec3 p = helix(t) + vec3(sin(aSeed.y * 40.0 + uTime), cos(aSeed.x * 40.0 - uTime), 0.0) * 0.025;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * uPixelRatio * (uCameraZ / -mvPosition.z);
  vAlpha = visible * (0.35 + 0.65 * aSeed.y);
}
`

const nodeVertex = `
attribute float aIndex;
uniform float uCount;
uniform float uActive;
uniform float uReveal;
uniform float uSize;
uniform float uPixelRatio;
uniform float uCameraZ;
varying float vActive;
varying float vAlpha;
${curve}
void main() {
  float t = uCount > 1.0 ? aIndex / (uCount - 1.0) : 0.5;
  float focus = 1.0 - clamp(abs(aIndex - uActive), 0.0, 1.0);
  vec4 mvPosition = modelViewMatrix * vec4(helix(t), 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * (1.0 + focus * 0.9) * uPixelRatio * (uCameraZ / -mvPosition.z);
  vActive = focus;
  vAlpha = step(t, uReveal + 0.001);
}
`

const pointFragment = `
uniform vec3 uColor;
uniform vec3 uMuted;
uniform float uOpacity;
varying float vAlpha;
#ifdef NODE
varying float vActive;
#endif
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float distanceSq = dot(offset, offset);
  if (distanceSq > 0.25) discard;
#ifdef NODE
  float ring = smoothstep(0.25, 0.2, distanceSq) * (1.0 - smoothstep(0.12, 0.07, distanceSq) * (1.0 - vActive));
  vec3 color = mix(uMuted, uColor, vActive);
  gl_FragColor = vec4(color, ring * vAlpha * uOpacity);
#else
  gl_FragColor = vec4(uColor, smoothstep(0.25, 0.0, distanceSq) * vAlpha * uOpacity);
#endif
  #include <colorspace_fragment>
}
`

export interface Helix {
  readonly object: Group
  update(time: number, reveal: number, fade: number, active: number): void
  setCount(count: number): void
  applyTheme(): void
  dispose(): void
}

export function createHelix(particles: number, pixelRatio: number, cameraZ: number): Helix {
  const group = new Group()
  const shared = {
    uTurns: { value: TURNS },
    uRadius: { value: RADIUS },
    uReveal: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uCameraZ: { value: cameraZ },
    uColor: { value: new Color() },
    uMuted: { value: new Color() },
  }

  const spinePositions = new Float32Array(SPINE_SAMPLES * 3)
  for (let i = 0; i < SPINE_SAMPLES; i++) {
    const t = i / (SPINE_SAMPLES - 1)
    const angle = t * TURNS * Math.PI * 2
    spinePositions.set([Math.cos(angle) * RADIUS, 1 - 2 * t, Math.sin(angle) * RADIUS], i * 3)
  }
  const spineGeometry = new BufferGeometry()
  spineGeometry.setAttribute('position', new BufferAttribute(spinePositions, 3))
  const spineMaterial = new LineBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false })
  const spine = new Line(spineGeometry, spineMaterial)

  const seeds = new Float32Array(particles * 2)
  for (let i = 0; i < particles; i++) {
    seeds[i * 2] = (i * 0.618034) % 1
    seeds[i * 2 + 1] = (i * 0.754877) % 1
  }
  const streamGeometry = new BufferGeometry()
  streamGeometry.setAttribute('position', new BufferAttribute(new Float32Array(particles * 3), 3))
  streamGeometry.setAttribute('aSeed', new BufferAttribute(seeds, 2))
  const streamMaterial = new ShaderMaterial({
    vertexShader: streamVertex,
    fragmentShader: pointFragment,
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, uTime: { value: 0 }, uSize: { value: 2.2 }, uOpacity: { value: 0.8 } },
  })
  const stream = new Points(streamGeometry, streamMaterial)
  stream.frustumCulled = false

  const nodeGeometry = new BufferGeometry()
  const nodeMaterial = new ShaderMaterial({
    vertexShader: nodeVertex,
    fragmentShader: pointFragment,
    defines: { NODE: '' },
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, uCount: { value: 1 }, uActive: { value: 0 }, uSize: { value: 15 }, uOpacity: { value: 1 } },
  })
  const nodes = new Points(nodeGeometry, nodeMaterial)
  nodes.frustumCulled = false

  const setCount = (count: number) => {
    const safe = Math.max(1, count)
    nodeGeometry.setAttribute('position', new BufferAttribute(new Float32Array(safe * 3), 3))
    nodeGeometry.setAttribute('aIndex', new BufferAttribute(Float32Array.from({ length: safe }, (_, i) => i), 1))
    nodeMaterial.uniforms.uCount.value = safe
  }
  setCount(1)

  group.add(spine, stream, nodes)

  const applyTheme = () => {
    const dark = isDarkTheme()
    shared.uColor.value.copy(themeColor('--primary', '#2dd4bf'))
    shared.uMuted.value.copy(themeColor(dark ? '--muted-foreground' : '--foreground', '#64748b'))
    spineMaterial.color.copy(shared.uMuted.value)
    streamMaterial.blending = dark ? AdditiveBlending : NormalBlending
    nodeMaterial.blending = dark ? AdditiveBlending : NormalBlending
    streamMaterial.needsUpdate = true
    nodeMaterial.needsUpdate = true
  }
  applyTheme()

  return {
    object: group,
    update(time, reveal, fade, active) {
      streamMaterial.uniforms.uTime.value = time
      shared.uReveal.value = reveal
      nodeMaterial.uniforms.uActive.value = active
      streamMaterial.uniforms.uOpacity.value = 0.8 * fade
      nodeMaterial.uniforms.uOpacity.value = fade
      spineMaterial.opacity = 0.35 * fade
      spineGeometry.setDrawRange(0, Math.max(2, Math.round(reveal * SPINE_SAMPLES)))
    },
    setCount,
    applyTheme,
    dispose() {
      spineGeometry.dispose()
      spineMaterial.dispose()
      streamGeometry.dispose()
      streamMaterial.dispose()
      nodeGeometry.dispose()
      nodeMaterial.dispose()
    },
  }
}
