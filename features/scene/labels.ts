import { Vector3, type Camera } from 'three'
import type { Viewport } from './anchor'

export interface LabelSpec {
  text: string
  detail: string
  emphasis?: boolean
}

export interface LabelLayer {
  place(index: number, world: Vector3, camera: Camera, viewport: Viewport, opacity: number): void
  hide(): void
  dispose(): void
}

const LABEL_CLASS =
  'absolute left-0 top-0 flex flex-col whitespace-nowrap leading-tight will-change-transform pointer-events-none'

export function createLabelLayer(container: HTMLElement, specs: readonly LabelSpec[]): LabelLayer {
  const projected = new Vector3()
  const nodes = specs.map((spec) => {
    const root = document.createElement('span')
    root.className = LABEL_CLASS
    root.style.opacity = '0'
    const title = document.createElement('span')
    title.className = spec.emphasis
      ? 'text-[12px] font-semibold text-primary'
      : 'text-[12px] font-semibold text-foreground'
    title.textContent = spec.text
    const detail = document.createElement('span')
    detail.className = 'font-mono text-[10px] tabular-nums text-muted-foreground'
    detail.textContent = spec.detail
    root.append(title)
    if (spec.detail) {
      root.append(detail)
    }
    container.append(root)
    return root
  })

  return {
    place(index, world, camera, viewport, opacity) {
      const node = nodes[index]
      projected.copy(world).project(camera)
      if (projected.z > 1 || opacity <= 0.01) {
        node.style.opacity = '0'
        return
      }
      const x = (projected.x * 0.5 + 0.5) * viewport.width
      const y = (-projected.y * 0.5 + 0.5) * viewport.height
      node.style.transform = `translate3d(${(x + 10).toFixed(1)}px, ${(y - 8).toFixed(1)}px, 0)`
      node.style.opacity = opacity.toFixed(3)
    },
    hide() {
      nodes.forEach((node) => {
        node.style.opacity = '0'
      })
    },
    dispose() {
      nodes.forEach((node) => node.remove())
    },
  }
}
