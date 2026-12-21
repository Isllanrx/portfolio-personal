import { WebGLRenderer } from 'three'

export type SceneFailure = 'unsupported' | 'context' | 'module'

export class SceneError extends Error {
  constructor(
    readonly reason: SceneFailure,
    options?: { cause?: unknown },
  ) {
    super(`3D scene unavailable: ${reason}`, options)
    this.name = 'SceneError'
  }
}

let support: boolean | null = null

export function supportsWebGL() {
  if (support !== null) {
    return support
  }
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2')
    support = Boolean(context)
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    support = false
  }
  return support
}

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i
let accelerated: boolean | null = null

export function supportsAcceleratedWebGL() {
  if (accelerated !== null) {
    return accelerated
  }
  try {
    const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
    const debug = context?.getExtension('WEBGL_debug_renderer_info')
    const renderer = context ? String(context.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : context.RENDERER)) : ''
    accelerated = Boolean(context) && !SOFTWARE_RENDERER.test(renderer)
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    accelerated = false
  }
  return accelerated
}

export function sceneFailure(error: unknown): SceneFailure {
  if (error instanceof SceneError) {
    return error.reason
  }
  return 'module'
}

const ATTEMPTS: WebGLPowerPreference[] = ['default', 'low-power']

export function createRenderer(canvas: HTMLCanvasElement) {
  if (!supportsWebGL()) {
    throw new SceneError('unsupported')
  }
  let lastError: unknown = null
  for (const powerPreference of ATTEMPTS) {
    try {
      return new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference })
    } catch (error) {
      lastError = error
    }
  }
  throw new SceneError('context', { cause: lastError })
}

export async function importWithRetry<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load()
  } catch {
    try {
      return await load()
    } catch (error) {
      throw new SceneError('module', { cause: error })
    }
  }
}
