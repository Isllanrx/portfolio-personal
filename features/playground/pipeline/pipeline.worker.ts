import { createEngine } from '@/shared/engine/engine'
import { projectPoints, runPipeline } from './pipeline-engine'
import { generateSample } from './sample-dataset'
import { ENGINE_FAILURE, type PipelineRequest } from './pipeline-protocol'

const engine = createEngine()
let sample: Uint8Array | null = null

addEventListener('message', async (event: MessageEvent<{ id: number; request: PipelineRequest }>) => {
  const { id, request } = event.data
  const data = request.type === 'sample' ? (sample ??= generateSample()) : request.type === 'file' ? request.data : null

  let target
  try {
    target = await engine
  } catch {
    postMessage({ id, error: ENGINE_FAILURE })
    return
  }

  try {
    if (data) {
      postMessage({ id, result: runPipeline(target, data) })
      return
    }
    if (request.type === 'project') {
      const { points } = projectPoints(target, request.axes)
      postMessage({ id, points }, { transfer: [points.buffer] })
    }
  } catch (error) {
    postMessage({ id, error: error instanceof Error ? error.message : String(error) })
  }
})
