import type { Engine } from '@/shared/engine/engine'

export const MAX_INPUT_BYTES = 64 * 1024 * 1024
export const NO_AXIS = 0xffffffff

const SUMMARY_FIELDS = 12
const COLUMN_FIELDS = 4
const STAT_FIELDS = 6

export type PipelineStatus = 'ok' | 'empty' | 'no-numeric' | 'too-large'

export interface ColumnProfile {
  index: number
  name: string
  numeric: boolean
  count: number
  nulls: number
  min: number
  max: number
  mean: number
  std: number
}

export interface PipelineResult {
  status: PipelineStatus
  bytes: number
  ms: number
  rowsTotal: number
  rowsBlank: number
  rowsMalformed: number
  rowsWellFormed: number
  rowsSilver: number
  rowsDropped: number
  columns: ColumnProfile[]
  numericColumns: ColumnProfile[]
  delimiter: string
  decimalComma: boolean
  sampled: number
}

const STATUS: Record<number, PipelineStatus> = { 0: 'ok', 1: 'empty', 2: 'no-numeric', 3: 'empty' }

const decoder = new TextDecoder()

const MAX_FRACTION = 8

export function columnFormat(column: ColumnProfile, tag: string) {
  const range = column.max - column.min
  const digits = range > 0 ? Math.min(MAX_FRACTION, Math.max(0, 4 - Math.ceil(Math.log10(range)))) : 2
  return new Intl.NumberFormat(tag, { maximumFractionDigits: digits })
}

function columnName(bytes: Uint8Array, index: number) {
  const name = decoder.decode(bytes).replaceAll('""', '"').trim()
  return name.length > 0 ? name : `col_${index + 1}`
}

function emptyResult(status: PipelineStatus, bytes: number): PipelineResult {
  return {
    status,
    bytes,
    ms: 0,
    rowsTotal: 0,
    rowsBlank: 0,
    rowsMalformed: 0,
    rowsWellFormed: 0,
    rowsSilver: 0,
    rowsDropped: 0,
    columns: [],
    numericColumns: [],
    delimiter: ',',
    decimalComma: false,
    sampled: 0,
  }
}

export function runPipeline(engine: Engine, data: Uint8Array): PipelineResult {
  if (data.byteLength > MAX_INPUT_BYTES) {
    return emptyResult('too-large', data.byteLength)
  }
  if (data.byteLength === 0) {
    return emptyResult('empty', 0)
  }

  const e = engine.exports
  const started = performance.now()
  const pointer = e.pipe_reserve(data.byteLength)
  if (pointer === 0) {
    return emptyResult('too-large', data.byteLength)
  }
  new Uint8Array(e.memory.buffer, pointer, data.byteLength).set(data)
  const code = e.pipe_run(data.byteLength)
  const ms = performance.now() - started

  const memory = e.memory.buffer
  const summary = new Uint32Array(memory, e.pipe_summary(), SUMMARY_FIELDS)
  const maxColumns = e.pipe_max_columns()
  const info = new Uint32Array(memory, e.pipe_columns(), maxColumns * COLUMN_FIELDS)
  const stats = new Float64Array(memory, e.pipe_stats(), maxColumns * STAT_FIELDS)
  const input = new Uint8Array(memory, e.pipe_input(), data.byteLength)

  const columns: ColumnProfile[] = []
  for (let index = 0; index < summary[7]; index++) {
    const base = index * COLUMN_FIELDS
    const stat = index * STAT_FIELDS
    columns.push({
      index,
      name: columnName(input.subarray(info[base], info[base + 1]), index),
      numeric: info[base + 2] === 1,
      count: stats[stat],
      nulls: stats[stat + 1],
      min: stats[stat + 2],
      max: stats[stat + 3],
      mean: stats[stat + 4],
      std: stats[stat + 5],
    })
  }

  return {
    status: STATUS[code] ?? 'empty',
    bytes: data.byteLength,
    ms,
    rowsTotal: summary[0],
    rowsBlank: summary[1],
    rowsMalformed: summary[2],
    rowsWellFormed: summary[3],
    rowsSilver: summary[4],
    rowsDropped: summary[5],
    columns,
    numericColumns: columns.filter((column) => column.numeric),
    delimiter: String.fromCharCode(summary[9] || 44),
    decimalComma: summary[11] === 1,
    sampled: summary[10],
  }
}

export function projectPoints(engine: Engine, axes: readonly [number, number, number]) {
  const e = engine.exports
  const started = performance.now()
  const count = e.pipe_project(axes[0], axes[1], axes[2])
  const points = new Float32Array(e.memory.buffer, e.pipe_points(), count * 3).slice()
  return { points, ms: performance.now() - started }
}
