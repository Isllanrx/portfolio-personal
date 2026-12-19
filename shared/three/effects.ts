import { Color, Vector2, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { AfterimagePass } from 'three/addons/postprocessing/AfterimagePass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

export interface BloomConfig {
  strength: number
  radius: number
  threshold: number
}

export interface EffectsConfig {
  background: Color
  bloom?: BloomConfig
  trails?: number
}

export interface RenderPipeline {
  render(): void
  setSize(width: number, height: number): void
  dispose(): void
}

export function createEffects(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  config: EffectsConfig,
): RenderPipeline {
  const previousColor = renderer.getClearColor(new Color())
  const previousAlpha = renderer.getClearAlpha()
  renderer.setClearColor(config.background, 1)

  const size = renderer.getSize(new Vector2())
  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(renderer.getPixelRatio())
  composer.setSize(size.x, size.y)
  composer.addPass(new RenderPass(scene, camera))

  const afterimage = config.trails ? new AfterimagePass(config.trails) : null
  if (afterimage) {
    composer.addPass(afterimage)
  }

  const bloom = config.bloom
    ? new UnrealBloomPass(new Vector2(size.x, size.y), config.bloom.strength, config.bloom.radius, config.bloom.threshold)
    : null
  if (bloom) {
    composer.addPass(bloom)
  }

  const output = new OutputPass()
  composer.addPass(output)

  return {
    render: () => composer.render(),
    setSize(width, height) {
      composer.setPixelRatio(renderer.getPixelRatio())
      composer.setSize(width, height)
    },
    dispose() {
      afterimage?.dispose()
      bloom?.dispose()
      output.dispose()
      composer.dispose()
      renderer.setClearColor(previousColor, previousAlpha)
    },
  }
}
