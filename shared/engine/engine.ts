export interface EngineExports {
  memory: WebAssembly.Memory
  flow_max(): number
  flow_select(slot: number): void
  flow_simd(): number
  flow_positions(): number
  flow_count(): number
  flow_init(count: number, seed: number): void
  flow_set_count(count: number): void
  flow_step(dt: number, pointerX: number, pointerY: number, pointerForce: number): void
  pipe_reserve(length: number): number
  pipe_run(length: number): number
  pipe_project(x: number, y: number, z: number): number
  pipe_input(): number
  pipe_summary(): number
  pipe_columns(): number
  pipe_stats(): number
  pipe_points(): number
  pipe_max_columns(): number
  raster_max_pixels(): number
  raster_pixels(): number
  raster_transform(): number
  raster_resize(width: number, height: number): number
  raster_clear(): void
  raster_finish(): void
  raster_draw(slot: number, near: number, far: number, alpha: number, size: number, additive: number): void
}

export interface Engine {
  exports: EngineExports
  bytes: number
  simd: boolean
}

const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
])

function supportsSimd() {
  try {
    return WebAssembly.validate(SIMD_PROBE)
  } catch {
    return false
  }
}

let compiled: Promise<{ module: WebAssembly.Module; bytes: number; simd: boolean }> | null = null

async function compileEngine() {
  const simd = supportsSimd()
  const url = simd ? '/wasm/engine-simd.wasm' : '/wasm/engine.wasm'
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`${url} responded ${response.status}`)
  }
  const bytes = Number(response.headers.get('content-length')) || 0
  if (WebAssembly.compileStreaming && response.headers.get('content-type')?.startsWith('application/wasm')) {
    return { module: await WebAssembly.compileStreaming(response), bytes, simd }
  }
  const buffer = await response.arrayBuffer()
  return { module: await WebAssembly.compile(buffer), bytes: buffer.byteLength, simd }
}

export async function createEngine(): Promise<Engine> {
  compiled ??= compileEngine().catch((error: unknown) => {
    compiled = null
    throw error
  })
  const { module, bytes, simd } = await compiled
  const instance = await WebAssembly.instantiate(module, {})
  return { exports: instance.exports as unknown as EngineExports, bytes, simd }
}
