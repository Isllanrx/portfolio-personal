import { MathUtils } from 'three'

export interface Viewport {
  width: number
  height: number
  unit: number
}

export interface Anchor {
  visible: boolean
  fade: number
  x: number
  y: number
  scale: number
}

export interface AnchorOptions {
  fill: number
  centerX?: number
  basis?: 'min' | 'height' | 'width'
}

const HIDDEN: Anchor = { visible: false, fade: 0, x: 0, y: 0, scale: 1 }

export function createViewport(width: number, height: number, cameraZ: number, fov: number): Viewport {
  const worldHeight = 2 * cameraZ * Math.tan(MathUtils.degToRad(fov / 2))
  return { width, height, unit: worldHeight / Math.max(height, 1) }
}

export function measureAnchor(element: Element | null, viewport: Viewport, options: AnchorOptions): Anchor {
  if (!element) {
    return HIDDEN
  }
  const rect = element.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0 || rect.bottom < 0 || rect.top > viewport.height) {
    return HIDDEN
  }
  const shown = Math.max(0, Math.min(rect.bottom, viewport.height) - Math.max(rect.top, 0))
  const fade = MathUtils.clamp((shown / Math.min(rect.height, viewport.height)) * 1.35, 0, 1)
  const centerX = rect.left + rect.width * (options.centerX ?? 0.5)
  const centerY = rect.top + rect.height / 2
  const basis =
    options.basis === 'height' ? rect.height : options.basis === 'width' ? rect.width : Math.min(rect.width, rect.height)

  return {
    visible: true,
    fade,
    x: (centerX - viewport.width / 2) * viewport.unit,
    y: -(centerY - viewport.height / 2) * viewport.unit,
    scale: (basis / 2) * viewport.unit * options.fill,
  }
}

export function easeOutExpo(t: number) {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)
}
