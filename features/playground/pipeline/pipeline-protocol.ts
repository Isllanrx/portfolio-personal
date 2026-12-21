import type { PipelineResult } from './pipeline-engine'

export const ENGINE_FAILURE = 'engine-unavailable'

export type PipelineRequest =
  | { type: 'sample' }
  | { type: 'file'; data: Uint8Array }
  | { type: 'project'; axes: readonly [number, number, number] }

export type PipelineReply =
  | { id: number; result: PipelineResult }
  | { id: number; points: Float32Array }
  | { id: number; error: string }
