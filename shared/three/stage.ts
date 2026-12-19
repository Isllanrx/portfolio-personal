import { PerspectiveCamera, Scene, type WebGLRenderer } from 'three'
import { createRenderer } from './webgl'
import type { RenderPipeline } from './effects'

export interface StageOptions {
  fov: number
  cameraZ: number
  maxPixelRatio: number
  animate: boolean
  onFrame?: (dt: number) => void
  onRender?: () => void
  onResize?: (width: number, height: number) => void
}

export interface Stage {
  renderer: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  requestRender(): void
  setAnimate(animate: boolean): void
  setPipeline(pipeline: RenderPipeline | null): void
  dispose(): void
}

const MAX_DT = 0.05

export function createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  const renderer = createRenderer(canvas)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.maxPixelRatio))
  renderer.setClearColor(0x000000, 0)

  const scene = new Scene()
  const camera = new PerspectiveCamera(options.fov, 1, 0.1, 100)
  camera.position.set(0, 0, options.cameraZ)

  let animate = options.animate
  let inView = false
  let pageVisible = document.visibilityState === 'visible'
  let contextLost = false
  let last = 0
  let pending = false
  let pipeline: RenderPipeline | null = null

  const render = () => {
    options.onRender?.()
    if (pipeline) {
      pipeline.render()
    } else {
      renderer.render(scene, camera)
    }
  }

  const tick = (time: number) => {
    const dt = last === 0 ? 1 / 60 : Math.min((time - last) / 1000, MAX_DT)
    last = time
    options.onFrame?.(dt)
    render()
  }

  const sync = () => {
    const running = animate && inView && pageVisible && !contextLost
    last = 0
    renderer.setAnimationLoop(running ? tick : null)
  }

  const requestRender = () => {
    if ((animate && inView && pageVisible) || pending || contextLost) {
      return
    }
    pending = true
    requestAnimationFrame(() => {
      pending = false
      render()
    })
  }

  const resize = () => {
    const parent = canvas.parentElement
    const width = Math.max(1, Math.round(parent?.clientWidth ?? canvas.clientWidth))
    const height = Math.max(1, Math.round(parent?.clientHeight ?? canvas.clientHeight))
    renderer.setSize(width, height, false)
    pipeline?.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    options.onResize?.(width, height)
    requestRender()
  }

  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.parentElement ?? canvas)

  const intersection = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    sync()
    requestRender()
  })
  intersection.observe(canvas)

  const onVisibility = () => {
    pageVisible = document.visibilityState === 'visible'
    sync()
  }
  document.addEventListener('visibilitychange', onVisibility)

  const onContextLost = (event: Event) => {
    event.preventDefault()
    contextLost = true
    sync()
  }
  const onContextRestored = () => {
    contextLost = false
    sync()
    requestRender()
  }
  canvas.addEventListener('webglcontextlost', onContextLost)
  canvas.addEventListener('webglcontextrestored', onContextRestored)

  resize()

  return {
    renderer,
    scene,
    camera,
    requestRender,
    setPipeline(next) {
      pipeline?.dispose()
      pipeline = next
      requestRender()
    },
    setAnimate(next) {
      animate = next
      sync()
      requestRender()
    },
    dispose() {
      renderer.setAnimationLoop(null)
      pipeline?.dispose()
      pipeline = null
      resizeObserver.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      renderer.dispose()
    },
  }
}

export { supportsWebGL } from './webgl'
