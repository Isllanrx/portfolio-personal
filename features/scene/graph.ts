import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineBasicMaterial,
  LineSegments,
  NormalBlending,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three'
import { isDarkTheme, themeColor } from '@/shared/three/theme-colors'
import type { LabelSpec } from './labels'

type Tone = 'primary' | 'bronze' | 'silver' | 'gold'

interface GraphNode {
  label: string
  system: string
  position: readonly [number, number, number]
  tone: Tone
}

const NODES: readonly GraphNode[] = [
  { label: 'React', system: 'VixPar · RAG', position: [-1.0, 0.42, 0.15], tone: 'primary' },
  { label: 'FastAPI', system: 'VixPar', position: [-0.42, 0.18, 0.38], tone: 'primary' },
  { label: 'LangChain', system: 'RAG', position: [-0.72, -0.36, 0.55], tone: 'primary' },
  { label: 'Qdrant', system: 'RAG', position: [-1.05, -0.78, 0.18], tone: 'primary' },
  { label: 'SQL Server', system: 'VixPar', position: [-0.18, -0.58, -0.28], tone: 'primary' },
  { label: 'PostgreSQL', system: 'VixPar · GCar', position: [0.26, -0.16, 0.1], tone: 'primary' },
  { label: 'Next.js', system: 'GCar', position: [1.0, 0.48, 0.05], tone: 'primary' },
  { label: 'Rust · axum', system: 'GCar', position: [0.66, 0.08, 0.42], tone: 'primary' },
  { label: 'Redis', system: 'GCar', position: [1.05, -0.5, -0.12], tone: 'primary' },
  { label: 'Bronze', system: 'Databricks', position: [-0.56, 0.96, -0.46], tone: 'bronze' },
  { label: 'Silver', system: 'Databricks', position: [0.0, 1.02, -0.56], tone: 'silver' },
  { label: 'Gold', system: 'Databricks', position: [0.56, 0.96, -0.46], tone: 'gold' },
]

const EDGES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [1, 4],
  [1, 5],
  [6, 7],
  [7, 5],
  [7, 8],
  [9, 10],
  [10, 11],
]

const TONES: Record<Exclude<Tone, 'primary'>, string> = {
  bronze: '#b0703c',
  silver: '#a9b0ba',
  gold: '#d9a93a',
}

export const GRAPH_LABELS: readonly LabelSpec[] = NODES.map((node) => ({
  text: node.label,
  detail: node.system,
  emphasis: node.tone !== 'primary',
}))

const flowVertex = `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec4 aSeed;
uniform float uTime;
uniform float uReveal;
uniform float uSize;
uniform float uPixelRatio;
uniform float uCameraZ;
varying float vAlpha;
void main() {
  float t = fract(aSeed.x + uTime * (0.08 + aSeed.y * 0.1));
  float bulge = sin(t * 3.14159);
  vec3 p = mix(aFrom, aTo, t) + (aSeed.yzw - 0.5) * 0.06 * bulge;
  vec4 mvPosition = modelViewMatrix * vec4(p * uReveal, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * uPixelRatio * (uCameraZ / -mvPosition.z);
  vAlpha = bulge * uReveal;
}
`

const nodeVertex = `
attribute vec3 aColor;
uniform float uReveal;
uniform float uSize;
uniform float uPixelRatio;
uniform float uCameraZ;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position * uReveal, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = uSize * uPixelRatio * (uCameraZ / -mvPosition.z) * uReveal;
  vColor = aColor;
  vAlpha = uReveal;
}
`

const flowFragment = `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float distanceSq = dot(offset, offset);
  if (distanceSq > 0.25) discard;
  gl_FragColor = vec4(uColor, smoothstep(0.25, 0.0, distanceSq) * vAlpha * uOpacity);
  #include <colorspace_fragment>
}
`

const nodeFragment = `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float distanceSq = dot(offset, offset);
  if (distanceSq > 0.25) discard;
  float core = smoothstep(0.25, 0.16, distanceSq);
  float halo = smoothstep(0.25, 0.0, distanceSq) * 0.45;
  gl_FragColor = vec4(vColor, max(core, halo) * vAlpha * uOpacity);
  #include <colorspace_fragment>
}
`

export interface Graph {
  readonly object: Group
  nodeWorld(index: number, target: Vector3): Vector3
  update(time: number, reveal: number, fade: number): void
  applyTheme(): void
  dispose(): void
}

export function createGraph(particles: number, pixelRatio: number, cameraZ: number): Graph {
  const group = new Group()
  const lengths = EDGES.map(([a, b]) => new Vector3(...NODES[a].position).distanceTo(new Vector3(...NODES[b].position)))
  const total = lengths.reduce((sum, length) => sum + length, 0)

  const from = new Float32Array(particles * 3)
  const to = new Float32Array(particles * 3)
  const seeds = new Float32Array(particles * 4)
  let cursor = 0
  let state = 0x6d2b79f5
  const next = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4_294_967_296
  }
  EDGES.forEach(([a, b], edge) => {
    const share = edge === EDGES.length - 1 ? particles - cursor : Math.round((lengths[edge] / total) * particles)
    for (let i = 0; i < share && cursor < particles; i++, cursor++) {
      from.set(NODES[a].position, cursor * 3)
      to.set(NODES[b].position, cursor * 3)
      seeds.set([next(), next(), next(), next()], cursor * 4)
    }
  })

  const flowGeometry = new BufferGeometry()
  flowGeometry.setAttribute('position', new BufferAttribute(new Float32Array(particles * 3), 3))
  flowGeometry.setAttribute('aFrom', new BufferAttribute(from, 3))
  flowGeometry.setAttribute('aTo', new BufferAttribute(to, 3))
  flowGeometry.setAttribute('aSeed', new BufferAttribute(seeds, 4))

  const shared = {
    uReveal: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uCameraZ: { value: cameraZ },
  }
  const flowMaterial = new ShaderMaterial({
    vertexShader: flowVertex,
    fragmentShader: flowFragment,
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, uTime: { value: 0 }, uSize: { value: 2.6 }, uOpacity: { value: 0.9 }, uColor: { value: new Color() } },
  })
  const flow = new Points(flowGeometry, flowMaterial)
  flow.frustumCulled = false

  const nodePositions = new Float32Array(NODES.flatMap((node) => [...node.position]))
  const nodeColors = new Float32Array(NODES.length * 3)
  const nodeGeometry = new BufferGeometry()
  nodeGeometry.setAttribute('position', new BufferAttribute(nodePositions, 3))
  nodeGeometry.setAttribute('aColor', new BufferAttribute(nodeColors, 3))
  const nodeMaterial = new ShaderMaterial({
    vertexShader: nodeVertex,
    fragmentShader: nodeFragment,
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, uSize: { value: 13 }, uOpacity: { value: 1 } },
  })
  const nodes = new Points(nodeGeometry, nodeMaterial)
  nodes.frustumCulled = false

  const edgePositions = new Float32Array(EDGES.flatMap(([a, b]) => [...NODES[a].position, ...NODES[b].position]))
  const edgeGeometry = new BufferGeometry()
  edgeGeometry.setAttribute('position', new BufferAttribute(edgePositions, 3))
  const edgeMaterial = new LineBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false })
  const edges = new LineSegments(edgeGeometry, edgeMaterial)

  group.add(edges, flow, nodes)

  const applyTheme = () => {
    const dark = isDarkTheme()
    const primary = themeColor('--primary', '#2dd4bf')
    flowMaterial.blending = dark ? AdditiveBlending : NormalBlending
    nodeMaterial.blending = dark ? AdditiveBlending : NormalBlending
    flowMaterial.uniforms.uColor.value = primary
    edgeMaterial.color.copy(themeColor(dark ? '--muted-foreground' : '--foreground', '#64748b'))
    NODES.forEach((node, index) => {
      const color = node.tone === 'primary' ? primary : new Color(TONES[node.tone])
      nodeColors.set([color.r, color.g, color.b], index * 3)
    })
    nodeGeometry.getAttribute('aColor').needsUpdate = true
    flowMaterial.needsUpdate = true
    nodeMaterial.needsUpdate = true
  }
  applyTheme()

  const local = new Vector3()

  return {
    object: group,
    nodeWorld(index, target) {
      local.set(...NODES[index].position)
      return target.copy(local).multiplyScalar(shared.uReveal.value).applyMatrix4(group.matrixWorld)
    },
    update(time, reveal, fade) {
      flowMaterial.uniforms.uTime.value = time
      shared.uReveal.value = Math.max(reveal, 0.0001)
      flowMaterial.uniforms.uOpacity.value = 0.9 * fade
      nodeMaterial.uniforms.uOpacity.value = fade
      edgeMaterial.opacity = 0.4 * fade * reveal
    },
    applyTheme,
    dispose() {
      flowGeometry.dispose()
      flowMaterial.dispose()
      nodeGeometry.dispose()
      nodeMaterial.dispose()
      edgeGeometry.dispose()
      edgeMaterial.dispose()
    },
  }
}
