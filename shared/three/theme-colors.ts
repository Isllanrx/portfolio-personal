import { Color, SRGBColorSpace } from 'three'
import { cssRgb } from '@/shared/lib/css-color'

export { isDarkTheme, observeTheme } from '@/shared/lib/css-color'

export function themeColor(variable: string, fallback: string): Color {
  const [r, g, b] = cssRgb(variable, fallback)
  return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace)
}
