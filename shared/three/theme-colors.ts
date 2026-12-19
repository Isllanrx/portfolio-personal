import { Color, SRGBColorSpace } from 'three'

let probe: CanvasRenderingContext2D | null = null

function probeContext() {
  if (!probe) {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    probe = canvas.getContext('2d', { willReadFrequently: true })
  }
  return probe
}

export function themeColor(variable: string, fallback: string): Color {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || fallback
  const context = probeContext()
  if (!context) {
    return new Color(fallback)
  }
  context.clearRect(0, 0, 1, 1)
  context.fillStyle = fallback
  context.fillStyle = value
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace)
}

export function isDarkTheme() {
  return document.documentElement.classList.contains('dark')
}

export function observeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
