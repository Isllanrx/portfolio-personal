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

export function cssRgb(variable: string, fallback: string): [number, number, number] {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || fallback
  const context = probeContext()
  if (!context) {
    return [0x2d, 0xd4, 0xbf]
  }
  context.clearRect(0, 0, 1, 1)
  context.fillStyle = fallback
  context.fillStyle = value
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

export function isDarkTheme() {
  return document.documentElement.classList.contains('dark')
}

export function observeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
