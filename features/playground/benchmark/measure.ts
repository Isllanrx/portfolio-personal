import { createEngine } from '@/shared/engine/engine'
import { wasmFlow, type FlowSource } from '@/shared/engine/flow-source'
import { jsFlow } from './flow-js'

const WARMUP_STEPS = 15
const CHUNK_STEPS = 10
const DT = 1 / 60

export interface MeasureOptions {
  count: number
  steps: number
  seed: number
  signal?: AbortSignal
}

export interface MeasureResult {
  wasmMs: number
  jsMs: number
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('Measurement aborted', 'AbortError')
  }
}

function yieldToBrowser() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0))
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle]
}

function timeSteps(source: FlowSource, steps: number, into: number[]) {
  for (let i = 0; i < steps; i++) {
    const started = performance.now()
    source.step(DT, 0, 0, 0)
    into.push(performance.now() - started)
  }
}

export async function measureEngines({ count, steps, seed, signal }: MeasureOptions): Promise<MeasureResult> {
  throwIfAborted(signal)
  const wasm = wasmFlow(await createEngine())
  const js = jsFlow()
  throwIfAborted(signal)

  for (const source of [wasm, js]) {
    source.init(count, seed)
    for (let i = 0; i < WARMUP_STEPS; i++) {
      source.step(DT, 0, 0, 0)
    }
  }

  const wasmTimes: number[] = []
  const jsTimes: number[] = []

  for (let done = 0; done < steps; done += CHUNK_STEPS) {
    throwIfAborted(signal)
    const chunk = Math.min(CHUNK_STEPS, steps - done)
    if ((done / CHUNK_STEPS) % 2 === 0) {
      timeSteps(wasm, chunk, wasmTimes)
      timeSteps(js, chunk, jsTimes)
    } else {
      timeSteps(js, chunk, jsTimes)
      timeSteps(wasm, chunk, wasmTimes)
    }
    await yieldToBrowser()
  }

  throwIfAborted(signal)
  return { wasmMs: median(wasmTimes), jsMs: median(jsTimes) }
}
