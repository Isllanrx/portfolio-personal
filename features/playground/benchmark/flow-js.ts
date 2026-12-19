import type { FlowSource } from '@/shared/engine/flow-source'

const MAX_PARTICLES = 40_000
const BOUND = 1.75
const EPS = 0.11
const FIELD_SCALE = 1.35
const FIELD_SPEED = 0.11
const FLOW_FORCE = 1.45
const DAMPING = 2.6
const MAX_SPEED = 1.4
const DEPTH_FORCE = 0.9
const DEPTH_RETURN = 0.45
const POINTER_SOFTENING = 0.08
const SPAWN_Y = 0.62
const SPAWN_Z = 0.55
const MAX_DT = 0.05
const SALT_POTENTIAL = 0x2f1bc4d7
const SALT_DEPTH = 0x9c71a3e5
const DEFAULT_SEED = 0x12345678
const UNIT = 1 / 8_388_608

function mixBits(value: number) {
  let h = value >>> 0
  h ^= h >>> 16
  h = Math.imul(h, 0x7feb352d)
  h ^= h >>> 15
  h = Math.imul(h, 0x846ca68b)
  h ^= h >>> 16
  return (h >>> 8) * UNIT - 1
}

function lattice(x: number, y: number, z: number, salt: number) {
  return mixBits(Math.imul(x, 0x9e3779b9) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35) ^ salt)
}

function fade(t: number) {
  return t * t * (3 - 2 * t)
}

function noise3(x: number, y: number, z: number, salt: number) {
  const fx = Math.floor(x)
  const fy = Math.floor(y)
  const fz = Math.floor(z)
  const u = fade(x - fx)
  const v = fade(y - fy)
  const w = fade(z - fz)
  const x00 = lattice(fx, fy, fz, salt) + (lattice(fx + 1, fy, fz, salt) - lattice(fx, fy, fz, salt)) * u
  const x10 = lattice(fx, fy + 1, fz, salt) + (lattice(fx + 1, fy + 1, fz, salt) - lattice(fx, fy + 1, fz, salt)) * u
  const x01 = lattice(fx, fy, fz + 1, salt) + (lattice(fx + 1, fy, fz + 1, salt) - lattice(fx, fy, fz + 1, salt)) * u
  const x11 =
    lattice(fx, fy + 1, fz + 1, salt) + (lattice(fx + 1, fy + 1, fz + 1, salt) - lattice(fx, fy + 1, fz + 1, salt)) * u
  const y0 = x00 + (x10 - x00) * v
  const y1 = x01 + (x11 - x01) * v
  return y0 + (y1 - y0) * w
}

function invSqrt(value: number) {
  return value <= 1e-12 ? 0 : 1 / Math.sqrt(value)
}

export function jsFlow(): FlowSource {
  const positions = new Float32Array(MAX_PARTICLES * 3)
  const velocities = new Float32Array(MAX_PARTICLES * 3)
  let count = 0
  let time = 0
  let rng = 0

  const unit = () => {
    let x = rng === 0 ? DEFAULT_SEED : rng
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    rng = x >>> 0
    return (rng >>> 8) * UNIT - 1
  }

  const respawn = (index: number) => {
    const base = index * 3
    positions[base] = unit() * BOUND
    positions[base + 1] = unit() * BOUND * SPAWN_Y
    positions[base + 2] = unit() * BOUND * SPAWN_Z
    velocities[base] = 0
    velocities[base + 1] = 0
    velocities[base + 2] = 0
  }

  const setCount = (next: number) => {
    const target = Math.min(next, MAX_PARTICLES)
    for (let index = count; index < target; index++) {
      respawn(index)
    }
    count = target
  }

  return {
    kind: 'js',
    max: MAX_PARTICLES,
    init(next, seed) {
      rng = seed >>> 0
      time = 0
      count = 0
      setCount(next)
    },
    setCount,
    positions: () => positions,
    step(dt, pointerX, pointerY, pointerForce) {
      const stepDt = dt > MAX_DT ? MAX_DT : dt
      time += stepDt
      const drift = time * FIELD_SPEED
      const invEps = 1 / (2 * EPS)

      for (let index = 0; index < count; index++) {
        const base = index * 3
        const px = positions[base]
        const py = positions[base + 1]
        const pz = positions[base + 2]
        const sx = px * FIELD_SCALE
        const sy = py * FIELD_SCALE
        const sz = pz * FIELD_SCALE + drift

        const right = noise3(sx + EPS, sy, sz, SALT_POTENTIAL)
        const left = noise3(sx - EPS, sy, sz, SALT_POTENTIAL)
        const up = noise3(sx, sy + EPS, sz, SALT_POTENTIAL)
        const down = noise3(sx, sy - EPS, sz, SALT_POTENTIAL)
        const depth = noise3(sx, sy, sz + EPS, SALT_DEPTH)

        const toX = pointerX - px
        const toY = pointerY - py
        const distanceSq = toX * toX + toY * toY + POINTER_SOFTENING
        const pull = (pointerForce * invSqrt(distanceSq)) / distanceSq

        const fx = (up - down) * invEps + toX * pull
        const fy = -(right - left) * invEps + toY * pull
        const fz = depth * DEPTH_FORCE - pz * DEPTH_RETURN

        let vx = velocities[base] + (fx * FLOW_FORCE - velocities[base] * DAMPING) * stepDt
        let vy = velocities[base + 1] + (fy * FLOW_FORCE - velocities[base + 1] * DAMPING) * stepDt
        let vz = velocities[base + 2] + (fz * FLOW_FORCE - velocities[base + 2] * DAMPING) * stepDt

        const speedSq = vx * vx + vy * vy + vz * vz
        if (speedSq > MAX_SPEED * MAX_SPEED) {
          const scale = MAX_SPEED * invSqrt(speedSq)
          vx *= scale
          vy *= scale
          vz *= scale
        }

        velocities[base] = vx
        velocities[base + 1] = vy
        velocities[base + 2] = vz

        const nx = px + vx * stepDt
        const ny = py + vy * stepDt
        const nz = pz + vz * stepDt

        if (Math.abs(nx) > BOUND || Math.abs(ny) > BOUND || Math.abs(nz) > BOUND) {
          respawn(index)
        } else {
          positions[base] = nx
          positions[base + 1] = ny
          positions[base + 2] = nz
        }
      }
    },
  }
}
