const DEFAULT_SEED: u32 = 0x1234_5678;

pub struct Rng(u32);

impl Rng {
    pub const fn zeroed() -> Self {
        Rng(0)
    }

    pub fn reseed(&mut self, seed: u32) {
        self.0 = seed;
    }

    pub fn unit(&mut self) -> f32 {
        let mut x = if self.0 == 0 { DEFAULT_SEED } else { self.0 };
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.0 = x;
        ((x >> 8) as f32) * (1.0 / 8_388_608.0) - 1.0
    }
}

fn mix_bits(mut h: u32) -> f32 {
    h ^= h >> 16;
    h = h.wrapping_mul(0x7feb_352d);
    h ^= h >> 15;
    h = h.wrapping_mul(0x846c_a68b);
    h ^= h >> 16;
    ((h >> 8) as f32) * (1.0 / 8_388_608.0) - 1.0
}

fn lattice(x: i32, y: i32, z: i32, salt: u32) -> f32 {
    let hx = (x as u32).wrapping_mul(0x9e37_79b9);
    let hy = (y as u32).wrapping_mul(0x85eb_ca6b);
    let hz = (z as u32).wrapping_mul(0xc2b2_ae35);
    mix_bits(hx ^ hy ^ hz ^ salt)
}

fn fade(t: f32) -> f32 {
    t * t * (3.0 - 2.0 * t)
}

fn lerp(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}

pub fn noise3(x: f32, y: f32, z: f32, salt: u32) -> f32 {
    let fx = x.floor();
    let fy = y.floor();
    let fz = z.floor();
    let xi = fx as i32;
    let yi = fy as i32;
    let zi = fz as i32;
    let u = fade(x - fx);
    let v = fade(y - fy);
    let w = fade(z - fz);

    let x00 = lerp(lattice(xi, yi, zi, salt), lattice(xi + 1, yi, zi, salt), u);
    let x10 = lerp(lattice(xi, yi + 1, zi, salt), lattice(xi + 1, yi + 1, zi, salt), u);
    let x01 = lerp(lattice(xi, yi, zi + 1, salt), lattice(xi + 1, yi, zi + 1, salt), u);
    let x11 = lerp(lattice(xi, yi + 1, zi + 1, salt), lattice(xi + 1, yi + 1, zi + 1, salt), u);

    lerp(lerp(x00, x10, v), lerp(x01, x11, v), w)
}

pub fn inv_sqrt(v: f32) -> f32 {
    if v <= 1e-12 {
        0.0
    } else {
        1.0 / v.sqrt()
    }
}

#[cfg(target_feature = "simd128")]
pub mod simd {
    use core::arch::wasm32::*;

    #[inline(always)]
    fn mix_bits(h: v128) -> v128 {
        let mut h = v128_xor(h, u32x4_shr(h, 16));
        h = i32x4_mul(h, u32x4_splat(0x7feb_352d));
        h = v128_xor(h, u32x4_shr(h, 15));
        h = i32x4_mul(h, u32x4_splat(0x846c_a68b));
        h = v128_xor(h, u32x4_shr(h, 16));
        let unit = f32x4_mul(f32x4_convert_u32x4(u32x4_shr(h, 8)), f32x4_splat(1.0 / 8_388_608.0));
        f32x4_sub(unit, f32x4_splat(1.0))
    }

    #[inline(always)]
    fn fade(t: v128) -> v128 {
        f32x4_mul(f32x4_mul(t, t), f32x4_sub(f32x4_splat(3.0), f32x4_mul(f32x4_splat(2.0), t)))
    }

    #[inline(always)]
    fn lerp(a: v128, b: v128, t: v128) -> v128 {
        f32x4_add(a, f32x4_mul(f32x4_sub(b, a), t))
    }

    #[inline(always)]
    fn corner(hx: v128, hy: v128, hz: v128, salt: v128) -> v128 {
        mix_bits(v128_xor(v128_xor(hx, hy), v128_xor(hz, salt)))
    }

    #[inline(always)]
    pub fn noise3x4(x: v128, y: v128, z: v128, salt: u32) -> v128 {
        let fx = f32x4_floor(x);
        let fy = f32x4_floor(y);
        let fz = f32x4_floor(z);
        let xi = i32x4_trunc_sat_f32x4(fx);
        let yi = i32x4_trunc_sat_f32x4(fy);
        let zi = i32x4_trunc_sat_f32x4(fz);
        let u = fade(f32x4_sub(x, fx));
        let v = fade(f32x4_sub(y, fy));
        let w = fade(f32x4_sub(z, fz));

        let one = i32x4_splat(1);
        let x0 = i32x4_mul(xi, u32x4_splat(0x9e37_79b9));
        let x1 = i32x4_mul(i32x4_add(xi, one), u32x4_splat(0x9e37_79b9));
        let y0 = i32x4_mul(yi, u32x4_splat(0x85eb_ca6b));
        let y1 = i32x4_mul(i32x4_add(yi, one), u32x4_splat(0x85eb_ca6b));
        let z0 = i32x4_mul(zi, u32x4_splat(0xc2b2_ae35));
        let z1 = i32x4_mul(i32x4_add(zi, one), u32x4_splat(0xc2b2_ae35));
        let s = u32x4_splat(salt);

        let x00 = lerp(corner(x0, y0, z0, s), corner(x1, y0, z0, s), u);
        let x10 = lerp(corner(x0, y1, z0, s), corner(x1, y1, z0, s), u);
        let x01 = lerp(corner(x0, y0, z1, s), corner(x1, y0, z1, s), u);
        let x11 = lerp(corner(x0, y1, z1, s), corner(x1, y1, z1, s), u);

        lerp(lerp(x00, x10, v), lerp(x01, x11, v), w)
    }

    #[inline(always)]
    pub fn inv_sqrt4(v: v128) -> v128 {
        let inverse = f32x4_div(f32x4_splat(1.0), f32x4_sqrt(v));
        v128_bitselect(f32x4_splat(0.0), inverse, f32x4_le(v, f32x4_splat(1e-12)))
    }
}
