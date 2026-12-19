export const SAMPLE_NAME = 'viagens.csv'
export const SAMPLE_ROWS = 1_000_000
export const SAMPLE_AXES = ['hora', 'duracao_min', 'distancia_km'] as const

const CITIES = ['Vitória', 'Vila Velha', 'Serra', 'Cariacica', 'Guarapari', 'Viana', 'Fundão', 'Linhares']
const MALFORMED_RATE = 0.012
const NULL_RATE = 0.018
const CHUNK_ROWS = 50_000
const BYTES_PER_ROW = 64
const HEADER = 'data;origem;hora;distancia_km;duracao_min;tarifa_brl;passageiros;avaliacao'
const HOUR_WEIGHTS = [1, 0.6, 0.4, 0.3, 0.4, 0.9, 2.2, 3.6, 3.9, 2.4, 1.8, 1.9, 2.3, 2.1, 1.8, 1.9, 2.4, 3.8, 4.2, 3.1, 2.4, 2, 1.7, 1.3]
const HOUR_TOTAL = HOUR_WEIGHTS.reduce((sum, weight) => sum + weight, 0)

function traffic(hour: number) {
  const morning = Math.exp(-((hour - 8) ** 2) / 2.2)
  const evening = Math.exp(-((hour - 18) ** 2) / 2.8)
  return 1 + morning * 0.9 + evening * 1.15
}

function pickHour(roll: number) {
  let remaining = roll * HOUR_TOTAL
  for (let hour = 0; hour < HOUR_WEIGHTS.length; hour++) {
    remaining -= HOUR_WEIGHTS[hour]
    if (remaining <= 0) {
      return hour
    }
  }
  return HOUR_WEIGHTS.length - 1
}

function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function decimal(value: number, digits: number) {
  return value.toFixed(digits).replace('.', ',')
}

function yieldToMain() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0))
}

function sampleRow(next: () => number, start: number) {
  const day = new Date(start + Math.floor(next() * 335) * 86_400_000).toISOString().slice(0, 10)
  const origin = CITIES[Math.floor(next() * CITIES.length)]
  const hour = pickHour(next())
  const load = traffic(hour + next() - 0.5)
  const distance = 1.5 + 58 * next() ** 1.7
  const duration = distance * (1.25 + 0.55 * next()) * load + 3 + next() * 6
  const surge = load > 1.4 ? 1 + (load - 1.4) * 0.5 : 1
  const fare = (5.4 + distance * 1.92 + duration * 0.31) * surge + next() * 4
  const passengers = 1 + Math.floor(next() ** 2.4 * 4)
  const rating = Math.min(5, Math.max(1, 4.6 - (load - 1) * 0.9 + (next() - 0.5) * 1.4))

  if (next() < MALFORMED_RATE) {
    return `${day};${origin};${hour};${decimal(distance, 2)}`
  }
  const missingDuration = next() < NULL_RATE
  const quotedOrigin = origin.includes(' ') ? `"${origin}"` : origin
  return [
    day,
    quotedOrigin,
    hour,
    decimal(distance, 2),
    missingDuration ? '' : decimal(duration, 1),
    decimal(fare, 2),
    passengers,
    decimal(rating, 1),
  ].join(';')
}

export async function buildSampleDataset(): Promise<Uint8Array> {
  const next = random(20261219)
  const start = Date.UTC(2026, 0, 1)
  const encoder = new TextEncoder()
  const buffer = new Uint8Array(HEADER.length + SAMPLE_ROWS * BYTES_PER_ROW)
  let offset = encoder.encodeInto(HEADER, buffer).written

  for (let first = 0; first < SAMPLE_ROWS; first += CHUNK_ROWS) {
    const last = Math.min(SAMPLE_ROWS, first + CHUNK_ROWS)
    const rows: string[] = []
    for (let row = first; row < last; row++) {
      rows.push(sampleRow(next, start))
    }
    offset += encoder.encodeInto(`\n${rows.join('\n')}`, buffer.subarray(offset)).written
    await yieldToMain()
  }

  return buffer.subarray(0, offset)
}
