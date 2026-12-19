import { Spherical, Vector3 } from 'three'

export type ChartView = 'perspective' | 'front' | 'top' | 'side'

export const CAMERA = new Vector3(4.1, 2.5, 4.9)
export const FOV = 34
export const PERSPECTIVE = new Spherical().setFromVector3(CAMERA)

const FLAT_FOV = 12
const FLAT = Math.PI / 2
const BASE_DISTANCE = CAMERA.length()
const FIT_ASPECT = 1.1
const EXPO_FLOOR = 2 ** -10

export const VIEWS: Record<ChartView, readonly [phi: number, theta: number, fov: number]> = {
  perspective: [PERSPECTIVE.phi, PERSPECTIVE.theta, FOV],
  front: [FLAT, 0, FLAT_FOV],
  top: [0.0001, 0, FLAT_FOV],
  side: [FLAT, -FLAT, FLAT_FOV],
}

export function easeOutExpo(progress: number) {
  return (1 - 2 ** (-10 * progress)) / (1 - EXPO_FLOOR)
}

export function framedDistance(aspect: number) {
  return BASE_DISTANCE * Math.max(1, FIT_ASPECT / Math.max(aspect, 0.3))
}

export function lens(fov: number) {
  return Math.tan((FOV * Math.PI) / 360) / Math.tan((fov * Math.PI) / 360)
}

export function shortestTurn(from: number, to: number) {
  const turn = (to - from) % (Math.PI * 2)
  return from + (turn > Math.PI ? turn - Math.PI * 2 : turn < -Math.PI ? turn + Math.PI * 2 : turn)
}
