import type { Engine } from './engine'

export interface FlowSource {
  readonly kind: 'wasm' | 'js'
  readonly max: number
  init(count: number, seed: number): void
  setCount(count: number): void
  step(dt: number, pointerX: number, pointerY: number, pointerForce: number): void
  positions(): Float32Array
}

export function wasmFlow(engine: Engine, slot = 0): FlowSource {
  const exports = engine.exports
  const select = () => exports.flow_select(slot)
  select()
  const max = exports.flow_max()
  const pointer = exports.flow_positions()
  let view = new Float32Array(exports.memory.buffer, pointer, max * 3)

  return {
    kind: 'wasm',
    max,
    init(count, seed) {
      select()
      exports.flow_init(count, seed)
    },
    setCount(count) {
      select()
      exports.flow_set_count(count)
    },
    step(dt, pointerX, pointerY, pointerForce) {
      select()
      exports.flow_step(dt, pointerX, pointerY, pointerForce)
    },
    positions() {
      if (view.buffer !== exports.memory.buffer) {
        view = new Float32Array(exports.memory.buffer, pointer, max * 3)
      }
      return view
    },
  }
}
