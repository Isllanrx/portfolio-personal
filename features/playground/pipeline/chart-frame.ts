import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type PerspectiveCamera,
} from 'three'
import { themeColor } from '@/shared/three/theme-colors'

export interface AxisSpec {
  name: string
  ticks: readonly string[]
}

export interface ChartFrame {
  group: Group
  setAxes(axes: readonly AxisSpec[]): void
  setFocus(point: Vector3 | null): void
  update(camera: PerspectiveCamera, width: number, height: number): void
  applyTheme(dark: boolean): void
  dispose(): void
}

const DIVISIONS = 4
const TICK_OUT = 1.14
const TITLE_OUT = 1.36
const TICK_DROP = -1.07
const TITLE_DROP = -1.2
const MIN_AXIS_PX = 36
const FADE_PX = 60
const GAP_X = 6
const GAP_Y = 3
const LABEL_CLASS =
  'pointer-events-none absolute left-0 top-0 whitespace-nowrap font-mono text-[10px] tabular-nums text-muted-foreground sm:text-[11px]'
const TITLE_CLASS =
  'pointer-events-none absolute left-0 top-0 whitespace-nowrap font-mono text-[11px] font-medium text-foreground sm:text-xs'

function gridGeometry() {
  const values: number[] = []
  for (let step = 0; step <= DIVISIONS; step++) {
    const t = (step / DIVISIONS) * 2 - 1
    values.push(t, -1, 0, t, 1, 0, -1, t, 0, 1, t, 0)
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(values), 3))
}

function tickSpot(axis: number, t: number, sx: number, sz: number, yEdge: Vector3, target: Vector3) {
  if (axis === 0) return target.set(t, TICK_DROP, sz * TICK_OUT)
  if (axis === 1) return target.set(yEdge.x, t, yEdge.z)
  return target.set(sx * TICK_OUT, TICK_DROP, t)
}

function titleSpot(axis: number, sx: number, sz: number, yEdge: Vector3, target: Vector3) {
  if (axis === 0) return target.set(0, TITLE_DROP, sz * TITLE_OUT)
  if (axis === 1) return target.set(yEdge.x, 1.24, yEdge.z)
  return target.set(sx * TITLE_OUT, TITLE_DROP, 0)
}

type Box = readonly [number, number, number, number]

interface Placed {
  node: HTMLElement
  opacity: number
  rank: number
  box: Box
}

function overlaps(a: Box, b: Box) {
  return Math.abs(a[0] - b[0]) * 2 < a[2] + b[2] + GAP_X * 2 && Math.abs(a[1] - b[1]) * 2 < a[3] + b[3] + GAP_Y * 2
}

export function createChartFrame(overlay: HTMLElement): ChartFrame {
  const group = new Group()
  const lineMaterial = new LineBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false })
  const fillMaterial = new MeshBasicMaterial({ transparent: true, opacity: 0.05, side: DoubleSide, depthWrite: false })
  const edgeMaterial = new LineBasicMaterial({ transparent: true, opacity: 0.95 })
  const dropMaterial = new LineDashedMaterial({ transparent: true, opacity: 0.85, dashSize: 0.05, gapSize: 0.035 })

  const grid = gridGeometry()
  const plane = new PlaneGeometry(2, 2)
  const walls = [0, 1, 2].map(() => {
    const wall = new Group()
    wall.add(new LineSegments(grid, lineMaterial), new Mesh(plane, fillMaterial))
    group.add(wall)
    return wall
  })
  const [floor, back, side] = walls
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -1
  side.rotation.y = Math.PI / 2

  const edgePositions = new Float32Array(18)
  const edgeGeometry = new BufferGeometry().setAttribute('position', new BufferAttribute(edgePositions, 3))
  const edges = new LineSegments(edgeGeometry, edgeMaterial)
  const dropPositions = new Float32Array(18)
  const dropGeometry = new BufferGeometry().setAttribute('position', new BufferAttribute(dropPositions, 3))
  const drops = new LineSegments(dropGeometry, dropMaterial)
  drops.visible = false
  drops.renderOrder = 1
  group.add(edges, drops)

  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.className = 'pointer-events-none absolute inset-0 overflow-hidden'
  overlay.appendChild(layer)

  let axes: readonly AxisSpec[] = []
  let ticks: HTMLSpanElement[][] = []
  let titles: HTMLSpanElement[] = []
  const sizes = new Map<HTMLElement, readonly [number, number]>()
  let sx = 0
  let sz = 0
  let focus: Vector3 | null = null
  const yEdge = new Vector3()
  const spot = new Vector3()
  const low = new Vector3()
  const high = new Vector3()

  const span = (className: string, text: string) => {
    const node = document.createElement('span')
    node.className = className
    node.textContent = text
    layer.appendChild(node)
    return node
  }

  const place = (node: HTMLElement, camera: PerspectiveCamera, width: number, height: number, alignRight: boolean) => {
    spot.project(camera)
    const x = (spot.x * 0.5 + 0.5) * width
    const y = (-spot.y * 0.5 + 0.5) * height
    const shift = alignRight ? 'translate(calc(-100% - 6px), -50%)' : 'translate(-50%, -50%)'
    node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) ${shift}`
    const box = sizes.get(node) ?? [0, 0]
    const centerX = alignRight ? x - 6 - box[0] / 2 : x
    return [centerX, y, box[0], box[1]] as const
  }

  const screenLength = (camera: PerspectiveCamera, width: number, height: number) => {
    low.project(camera)
    high.project(camera)
    return Math.hypot(((high.x - low.x) * width) / 2, ((high.y - low.y) * height) / 2)
  }

  const writeEdges = () => {
    edgePositions.set([-1, -1, sz, 1, -1, sz, yEdge.x, -1, yEdge.z, yEdge.x, 1, yEdge.z, sx, -1, -1, sx, -1, 1])
    edgeGeometry.getAttribute('position').needsUpdate = true
    back.position.z = -sz
    side.position.x = -sx
  }

  const writeDrops = () => {
    if (!focus) return
    const { x, y, z } = focus
    dropPositions.set([x, y, z, x, -1, z, x, y, z, x, y, -sz, x, y, z, -sx, y, z])
    dropGeometry.getAttribute('position').needsUpdate = true
    drops.computeLineDistances()
  }

  return {
    group,
    setAxes(next) {
      axes = next
      layer.replaceChildren()
      ticks = axes.map((axis) => axis.ticks.map((label) => span(LABEL_CLASS, label)))
      titles = axes.map((axis) => span(TITLE_CLASS, axis.name))
      sizes.clear()
      for (const node of layer.children) {
        const element = node as HTMLElement
        sizes.set(element, [element.offsetWidth, element.offsetHeight])
      }
    },
    setFocus(point) {
      focus = point ? point.clone() : null
      drops.visible = focus !== null
      writeDrops()
    },
    update(camera, width, height) {
      const nextX = camera.position.x >= 0 ? 1 : -1
      const nextZ = camera.position.z >= 0 ? 1 : -1
      const backOuter = spot.set(nextX, 0, -nextZ).project(camera).x
      const sideOuter = spot.set(-nextX, 0, nextZ).project(camera).x
      const edgeX = backOuter <= sideOuter ? nextX : -nextX
      if (nextX !== sx || nextZ !== sz || edgeX !== yEdge.x) {
        sx = nextX
        sz = nextZ
        yEdge.set(edgeX, 0, edgeX === sx ? -sz : sz)
        writeEdges()
        writeDrops()
      }
      const placed: Placed[] = []
      axes.forEach((axis, index) => {
        tickSpot(index, -1, sx, sz, yEdge, low)
        tickSpot(index, 1, sx, sz, yEdge, high)
        const length = screenLength(camera, width, height)
        const opacity = Math.min(1, Math.max(0, (length - MIN_AXIS_PX) / FADE_PX))
        const count = axis.ticks.length
        titleSpot(index, sx, sz, yEdge, spot)
        placed.push({ node: titles[index], opacity, rank: 0, box: place(titles[index], camera, width, height, false) })
        ticks[index].forEach((node, tick) => {
          tickSpot(index, count > 1 ? (tick / (count - 1)) * 2 - 1 : 0, sx, sz, yEdge, spot)
          const end = tick === 0 || tick === count - 1
          placed.push({ node, opacity, rank: end ? 1 : 2, box: place(node, camera, width, height, index === 1) })
        })
      })
      const kept: Placed['box'][] = []
      placed
        .sort((a, b) => a.rank - b.rank)
        .forEach(({ node, opacity, box }) => {
          const clash = opacity > 0 && kept.some((other) => overlaps(box, other))
          node.style.opacity = String(clash ? 0 : opacity)
          if (opacity > 0 && !clash) kept.push(box)
        })
    },
    applyTheme(dark) {
      lineMaterial.color.copy(themeColor(dark ? '--border' : '--muted-foreground', '#334155'))
      lineMaterial.opacity = dark ? 0.7 : 0.28
      fillMaterial.color.copy(themeColor('--primary', '#2dd4bf'))
      fillMaterial.opacity = dark ? 0.035 : 0.05
      edgeMaterial.color.copy(themeColor('--primary', '#2dd4bf'))
      dropMaterial.color.copy(themeColor('--foreground', '#e2e8f0'))
    },
    dispose() {
      layer.remove()
      grid.dispose()
      plane.dispose()
      edgeGeometry.dispose()
      dropGeometry.dispose()
      lineMaterial.dispose()
      fillMaterial.dispose()
      edgeMaterial.dispose()
      dropMaterial.dispose()
    },
  }
}
