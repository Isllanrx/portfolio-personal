import type { PipelineResult } from './pipeline-engine'
import type { PipelineReply, PipelineRequest } from './pipeline-protocol'

interface Pending {
  resolve: (reply: PipelineReply) => void
  reject: (error: Error) => void
}

const pending = new Map<number, Pending>()
let worker: Worker | null = null
let sequence = 0
let sample: Promise<PipelineResult> | null = null

function fail(error: Error) {
  for (const entry of pending.values()) entry.reject(error)
  pending.clear()
  worker?.terminate()
  worker = null
  sample = null
}

function connect() {
  if (worker) return worker
  const created = new Worker(new URL('./pipeline.worker.ts', import.meta.url), { type: 'module' })
  created.addEventListener('message', (event: MessageEvent<PipelineReply>) => {
    const entry = pending.get(event.data.id)
    pending.delete(event.data.id)
    if (!entry) return
    if ('error' in event.data) entry.reject(new Error(event.data.error))
    else entry.resolve(event.data)
  })
  created.addEventListener('error', (event) => fail(new Error(`Pipeline worker failed: ${event.message}`)))
  worker = created
  return created
}

function send(request: PipelineRequest, transfer: Transferable[] = []) {
  const id = ++sequence
  return new Promise<PipelineReply>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    connect().postMessage({ id, request }, transfer)
  })
}

function resultOf(reply: PipelineReply) {
  if (!('result' in reply)) throw new Error('Pipeline worker answered without a result')
  return reply.result
}

export function processSample() {
  if (!sample) {
    const run = send({ type: 'sample' }).then(resultOf)
    run.catch(() => {
      if (sample === run) sample = null
    })
    sample = run
  }
  return sample
}

export function processFile(data: Uint8Array) {
  sample = null
  return send({ type: 'file', data }, [data.buffer]).then(resultOf)
}

export async function projectAxes(axes: readonly [number, number, number]) {
  const reply = await send({ type: 'project', axes })
  if (!('points' in reply)) throw new Error('Pipeline worker answered without points')
  return reply.points
}
