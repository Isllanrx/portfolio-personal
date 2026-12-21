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
