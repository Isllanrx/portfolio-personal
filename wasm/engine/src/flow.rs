use crate::global::Global;
use crate::noise::{inv_sqrt, noise3, Rng};

const MAX_PARTICLES: usize = 40_000;
const MAX_COMPONENTS: usize = MAX_PARTICLES * 3;
const BOUND: f32 = 1.75;
const EPS: f32 = 0.11;
const FIELD_SCALE: f32 = 1.35;
const FIELD_SPEED: f32 = 0.11;
const FLOW_FORCE: f32 = 1.45;
const DAMPING: f32 = 2.6;
const MAX_SPEED: f32 = 1.4;
const DEPTH_FORCE: f32 = 0.9;
const DEPTH_RETURN: f32 = 0.45;
const POINTER_SOFTENING: f32 = 0.08;
const SPAWN_Y: f32 = 0.62;
const SPAWN_Z: f32 = 0.55;
const MAX_DT: f32 = 0.05;
const SALT_POTENTIAL: u32 = 0x2f1b_c4d7;
const SALT_DEPTH: u32 = 0x9c71_a3e5;

struct Flow {
    positions: [f32; MAX_COMPONENTS],
    velocities: [f32; MAX_COMPONENTS],
    count: usize,
    time: f32,
    rng: Rng,
}

const fn empty() -> Flow {
    Flow {
        positions: [0.0; MAX_COMPONENTS],
        velocities: [0.0; MAX_COMPONENTS],
        count: 0,
        time: 0.0,
        rng: Rng::zeroed(),
    }
}

static FLOWS: [Global<Flow>; 2] = [Global::new(empty()), Global::new(empty())];
static SLOT: Global<usize> = Global::new(0);

fn flow() -> &'static mut Flow {
    FLOWS[*SLOT.get()].get()
}

pub(crate) fn particles(slot: usize) -> &'static [f32] {
    let f = FLOWS[slot.min(FLOWS.len() - 1)].get();
    &f.positions[..f.count * 3]
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_select(slot: u32) {
    *SLOT.get() = (slot as usize).min(FLOWS.len() - 1);
}

fn respawn(f: &mut Flow, index: usize) {
    let base = index * 3;
    f.positions[base] = f.rng.unit() * BOUND;
    f.positions[base + 1] = f.rng.unit() * BOUND * SPAWN_Y;
    f.positions[base + 2] = f.rng.unit() * BOUND * SPAWN_Z;
    f.velocities[base] = 0.0;
    f.velocities[base + 1] = 0.0;
    f.velocities[base + 2] = 0.0;
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_max() -> u32 {
    MAX_PARTICLES as u32
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_positions() -> *const f32 {
    flow().positions.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_count() -> u32 {
    flow().count as u32
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_init(count: u32, seed: u32) {
    let f = flow();
    f.rng.reseed(seed);
    f.time = 0.0;
    f.count = 0;
    flow_set_count(count);
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_set_count(count: u32) {
    let f = flow();
    let target = (count as usize).min(MAX_PARTICLES);
    for index in f.count..target {
        respawn(f, index);
    }
    f.count = target;
}

struct Step {
    dt: f32,
    drift: f32,
    inv_eps: f32,
    pointer_x: f32,
    pointer_y: f32,
    pointer_force: f32,
}

fn settle(f: &mut Flow, index: usize, dt: f32, velocity: [f32; 3]) {
    let base = index * 3;
    f.velocities[base] = velocity[0];
    f.velocities[base + 1] = velocity[1];
    f.velocities[base + 2] = velocity[2];

    let nx = f.positions[base] + velocity[0] * dt;
    let ny = f.positions[base + 1] + velocity[1] * dt;
    let nz = f.positions[base + 2] + velocity[2] * dt;

    if nx.abs() > BOUND || ny.abs() > BOUND || nz.abs() > BOUND {
        respawn(f, index);
    } else {
        f.positions[base] = nx;
        f.positions[base + 1] = ny;
        f.positions[base + 2] = nz;
    }
}

fn step_one(f: &mut Flow, index: usize, s: &Step) {
    let base = index * 3;
    let px = f.positions[base];
    let py = f.positions[base + 1];
    let pz = f.positions[base + 2];

    let sx = px * FIELD_SCALE;
    let sy = py * FIELD_SCALE;
    let sz = pz * FIELD_SCALE + s.drift;

    let right = noise3(sx + EPS, sy, sz, SALT_POTENTIAL);
    let left = noise3(sx - EPS, sy, sz, SALT_POTENTIAL);
    let up = noise3(sx, sy + EPS, sz, SALT_POTENTIAL);
    let down = noise3(sx, sy - EPS, sz, SALT_POTENTIAL);
    let depth = noise3(sx, sy, sz + EPS, SALT_DEPTH);

    let to_x = s.pointer_x - px;
    let to_y = s.pointer_y - py;
    let distance_sq = to_x * to_x + to_y * to_y + POINTER_SOFTENING;
    let pull = s.pointer_force * inv_sqrt(distance_sq) / distance_sq;

    let fx = (up - down) * s.inv_eps + to_x * pull;
    let fy = -(right - left) * s.inv_eps + to_y * pull;
    let fz = depth * DEPTH_FORCE - pz * DEPTH_RETURN;

    let mut vx = f.velocities[base] + (fx * FLOW_FORCE - f.velocities[base] * DAMPING) * s.dt;
    let mut vy = f.velocities[base + 1] + (fy * FLOW_FORCE - f.velocities[base + 1] * DAMPING) * s.dt;
    let mut vz = f.velocities[base + 2] + (fz * FLOW_FORCE - f.velocities[base + 2] * DAMPING) * s.dt;

    let speed_sq = vx * vx + vy * vy + vz * vz;
    if speed_sq > MAX_SPEED * MAX_SPEED {
        let scale = MAX_SPEED * inv_sqrt(speed_sq);
        vx *= scale;
        vy *= scale;
        vz *= scale;
    }

    settle(f, index, s.dt, [vx, vy, vz]);
}

#[cfg(target_feature = "simd128")]
fn step_lanes(f: &mut Flow, s: &Step) -> usize {
    use crate::noise::simd::{inv_sqrt4, noise3x4};
    use core::arch::wasm32::*;

    fn gather(values: &[f32], base: usize, axis: usize) -> v128 {
        let at = base + axis;
        f32x4(values[at], values[at + 3], values[at + 6], values[at + 9])
    }

    fn lanes(v: v128) -> [f32; 4] {
        [
            f32x4_extract_lane::<0>(v),
            f32x4_extract_lane::<1>(v),
            f32x4_extract_lane::<2>(v),
            f32x4_extract_lane::<3>(v),
        ]
    }

    let simd_count = f.count - f.count % 4;
    let scale = f32x4_splat(FIELD_SCALE);
    let eps = f32x4_splat(EPS);
    let drift = f32x4_splat(s.drift);
    let inv_eps = f32x4_splat(s.inv_eps);
    let dt = f32x4_splat(s.dt);
    let flow_force = f32x4_splat(FLOW_FORCE);
    let damping = f32x4_splat(DAMPING);
    let max_speed = f32x4_splat(MAX_SPEED);
    let max_speed_sq = f32x4_splat(MAX_SPEED * MAX_SPEED);

    for index in (0..simd_count).step_by(4) {
        let base = index * 3;
        let px = gather(&f.positions, base, 0);
        let py = gather(&f.positions, base, 1);
        let pz = gather(&f.positions, base, 2);

        let sx = f32x4_mul(px, scale);
        let sy = f32x4_mul(py, scale);
        let sz = f32x4_add(f32x4_mul(pz, scale), drift);

        let right = noise3x4(f32x4_add(sx, eps), sy, sz, SALT_POTENTIAL);
        let left = noise3x4(f32x4_sub(sx, eps), sy, sz, SALT_POTENTIAL);
        let up = noise3x4(sx, f32x4_add(sy, eps), sz, SALT_POTENTIAL);
        let down = noise3x4(sx, f32x4_sub(sy, eps), sz, SALT_POTENTIAL);
        let depth = noise3x4(sx, sy, f32x4_add(sz, eps), SALT_DEPTH);

        let to_x = f32x4_sub(f32x4_splat(s.pointer_x), px);
        let to_y = f32x4_sub(f32x4_splat(s.pointer_y), py);
        let distance_sq = f32x4_add(
            f32x4_add(f32x4_mul(to_x, to_x), f32x4_mul(to_y, to_y)),
            f32x4_splat(POINTER_SOFTENING),
        );
        let pull = f32x4_div(f32x4_mul(f32x4_splat(s.pointer_force), inv_sqrt4(distance_sq)), distance_sq);

        let fx = f32x4_add(f32x4_mul(f32x4_sub(up, down), inv_eps), f32x4_mul(to_x, pull));
        let fy = f32x4_add(f32x4_mul(f32x4_neg(f32x4_sub(right, left)), inv_eps), f32x4_mul(to_y, pull));
        let fz = f32x4_sub(f32x4_mul(depth, f32x4_splat(DEPTH_FORCE)), f32x4_mul(pz, f32x4_splat(DEPTH_RETURN)));

        let integrate = |velocity: v128, force: v128| {
            f32x4_add(
                velocity,
                f32x4_mul(f32x4_sub(f32x4_mul(force, flow_force), f32x4_mul(velocity, damping)), dt),
            )
        };
        let vx = integrate(gather(&f.velocities, base, 0), fx);
        let vy = integrate(gather(&f.velocities, base, 1), fy);
        let vz = integrate(gather(&f.velocities, base, 2), fz);

        let speed_sq = f32x4_add(f32x4_add(f32x4_mul(vx, vx), f32x4_mul(vy, vy)), f32x4_mul(vz, vz));
        let fast = f32x4_gt(speed_sq, max_speed_sq);
        let limit = f32x4_mul(max_speed, inv_sqrt4(speed_sq));
        let vx = lanes(v128_bitselect(f32x4_mul(vx, limit), vx, fast));
        let vy = lanes(v128_bitselect(f32x4_mul(vy, limit), vy, fast));
        let vz = lanes(v128_bitselect(f32x4_mul(vz, limit), vz, fast));

        for lane in 0..4 {
            settle(f, index + lane, s.dt, [vx[lane], vy[lane], vz[lane]]);
        }
    }
    simd_count
}

#[cfg(not(target_feature = "simd128"))]
fn step_lanes(_: &mut Flow, _: &Step) -> usize {
    0
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_simd() -> u32 {
    u32::from(cfg!(target_feature = "simd128"))
}

#[unsafe(no_mangle)]
pub extern "C" fn flow_step(dt: f32, pointer_x: f32, pointer_y: f32, pointer_force: f32) {
    let f = flow();
    let step_dt = if dt > MAX_DT { MAX_DT } else { dt };
    f.time += step_dt;
    let step = Step {
        dt: step_dt,
        drift: f.time * FIELD_SPEED,
        inv_eps: 1.0 / (2.0 * EPS),
        pointer_x,
        pointer_y,
        pointer_force,
    };
    let done = step_lanes(f, &step);
    for index in done..f.count {
        step_one(f, index, &step);
    }
}
