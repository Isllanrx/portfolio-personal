use crate::flow::particles;
use crate::global::Global;

const MAX_PIXELS: usize = 1 << 21;
const TRANSFORM_FIELDS: usize = 16;
const BOUND: f32 = 1.75;
const NEAR_PLANE: f32 = 0.1;
const POINT_SCALE: f32 = 4.0;
const FAR_ALPHA: f32 = 0.28;
const SUBPIXEL: f32 = 1.5;
const SUBPIXEL_COVERAGE: f32 = 0.45;
const EDGE_OUTER: f32 = 0.25;
const EDGE_INNER: f32 = 0.02;

struct Raster {
    pixels: [u32; MAX_PIXELS],
    width: usize,
    height: usize,
}

static RASTER: Global<Raster> = Global::new(Raster {
    pixels: [0; MAX_PIXELS],
    width: 0,
    height: 0,
});

static TRANSFORM: Global<[f32; TRANSFORM_FIELDS]> = Global::new([0.0; TRANSFORM_FIELDS]);

#[unsafe(no_mangle)]
pub extern "C" fn raster_max_pixels() -> u32 {
    MAX_PIXELS as u32
}

#[unsafe(no_mangle)]
pub extern "C" fn raster_pixels() -> *const u32 {
    RASTER.get().pixels.as_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn raster_transform() -> *mut f32 {
    TRANSFORM.get().as_mut_ptr()
}

#[unsafe(no_mangle)]
pub extern "C" fn raster_resize(width: u32, height: u32) -> u32 {
    let r = RASTER.get();
    let (width, height) = (width as usize, height as usize);
    if width == 0 || height == 0 || width * height > MAX_PIXELS {
        return 0;
    }
    r.width = width;
    r.height = height;
    raster_clear();
    1
}

#[unsafe(no_mangle)]
pub extern "C" fn raster_clear() {
    let r = RASTER.get();
    r.pixels[..r.width * r.height].fill(0);
}

#[unsafe(no_mangle)]
pub extern "C" fn raster_finish() {
    let r = RASTER.get();
    for pixel in &mut r.pixels[..r.width * r.height] {
        if *pixel == 0 {
            continue;
        }
        let red = *pixel & 0xff;
        let green = (*pixel >> 8) & 0xff;
        let blue = (*pixel >> 16) & 0xff;
        let alpha = (*pixel >> 24).max(red).max(green).max(blue);
        *pixel = (red * 255 / alpha) | ((green * 255 / alpha) << 8) | ((blue * 255 / alpha) << 16) | (alpha << 24);
    }
}

fn mix(far: u32, near: u32, weight: u32) -> u32 {
    let mut out = 0;
    for shift in [0, 8, 16] {
        let a = (far >> shift) & 0xff;
        let b = (near >> shift) & 0xff;
        out |= ((a * (256 - weight) + b * weight) >> 8) << shift;
    }
    out
}

fn edge(distance_sq: f32) -> f32 {
    let t = ((distance_sq - EDGE_OUTER) / (EDGE_INNER - EDGE_OUTER)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

fn put(r: &mut Raster, x: i32, y: i32, color: u32, alpha: f32, additive: bool) {
    if x < 0 || y < 0 || x as usize >= r.width || y as usize >= r.height {
        return;
    }
    let a = (alpha * 255.0).min(255.0) as u32;
    if a == 0 {
        return;
    }
    let pixel = &mut r.pixels[y as usize * r.width + x as usize];
    let inverse = 255 - a;
    let mut out = 0;
    for shift in [0, 8, 16] {
        let source = ((color >> shift) & 0xff) * a / 255;
        let target = (*pixel >> shift) & 0xff;
        let channel = if additive {
            (target + source).min(255)
        } else {
            source + target * inverse / 255
        };
        out |= channel << shift;
    }
    let target_alpha = *pixel >> 24;
    let out_alpha = if additive {
        (target_alpha + a * a / 255).min(255)
    } else {
        a + target_alpha * inverse / 255
    };
    *pixel = out | (out_alpha << 24);
}

fn splat(r: &mut Raster, sx: f32, sy: f32, size: f32, color: u32, alpha: f32, additive: bool) {
    if size <= SUBPIXEL {
        let coverage = (SUBPIXEL_COVERAGE * size * size).min(1.0);
        put(r, sx.floor() as i32, sy.floor() as i32, color, alpha * coverage, additive);
        return;
    }
    let half = size * 0.5;
    let inverse = 1.0 / size;
    for y in (sy - half).floor() as i32..(sy + half).ceil() as i32 {
        let dy = (y as f32 + 0.5 - sy) * inverse;
        let dy_sq = dy * dy;
        if dy_sq > EDGE_OUTER {
            continue;
        }
        for x in (sx - half).floor() as i32..(sx + half).ceil() as i32 {
            let dx = (x as f32 + 0.5 - sx) * inverse;
            let distance_sq = dx * dx + dy_sq;
            if distance_sq <= EDGE_OUTER {
                put(r, x, y, color, alpha * edge(distance_sq), additive);
            }
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn raster_draw(slot: u32, near: u32, far: u32, alpha: f32, size: f32, additive: u32) {
    let r = RASTER.get();
    let t = *TRANSFORM.get();
    let (center_x, center_y, focal, camera_z) = (t[12], t[13], t[14], t[15]);
    let additive = additive != 0;
    let (points, _) = particles(slot as usize).as_chunks::<3>();
    for p in points {
        let wx = t[0] * p[0] + t[1] * p[1] + t[2] * p[2] + t[9];
        let wy = t[3] * p[0] + t[4] * p[1] + t[5] * p[2] + t[10];
        let wz = t[6] * p[0] + t[7] * p[1] + t[8] * p[2] + t[11];
        let depth = camera_z - wz;
        if depth <= NEAR_PLANE {
            continue;
        }
        let inverse = 1.0 / depth;
        let near_weight = ((p[2] + BOUND) / (2.0 * BOUND)).clamp(0.0, 1.0);
        splat(
            r,
            center_x + wx * focal * inverse,
            center_y - wy * focal * inverse,
            size * POINT_SCALE * inverse,
            mix(far, near, (near_weight * 256.0) as u32),
            alpha * (FAR_ALPHA + (1.0 - FAR_ALPHA) * near_weight),
            additive,
        );
    }
}
