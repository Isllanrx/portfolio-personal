# Isllan Toso | Portfolio

Personal portfolio of a Python backend developer, live at [isllan.dev](https://isllan.dev). Next.js 16 renders the pages, a single three.js scene draws the 3D layer behind them, and a Rust engine compiled to WebAssembly does the heavy work in the browser.

## What is inside

- **One 3D scene for the whole site.** A fixed WebGL canvas anchors formations to page sections: a particle flow field in the hero, a graph of the production stack, a helix that follows the active role in the experience timeline, and a background field that tilts and speeds up with scroll. Both particle systems are simulated in Rust/WASM.
- **Engineering Playground** (`/playground`):
  - **Data pipeline.** A one million row CSV, or your own file up to 64 MB, goes through Bronze, Silver and Gold in Rust/WASM. It renders as a 3D point cloud with axis scales, grid walls, floor shadow, point inspection and front, top and side camera views. Nothing leaves the browser.
  - **Benchmark.** The same flow field in JavaScript and Rust/WASM, measured live on the visitor's device.
- **SIMD128.** The engine ships as two builds: `engine.wasm` (scalar) and `engine-simd.wasm`, which processes four particles per instruction. The client loads the SIMD build when `WebAssembly.validate` accepts it, and both produce bit-identical results.
- **Clean URLs in three languages.** Portuguese, English and Spanish are served from the same paths. The proxy picks the language from the `NEXT_LOCALE` cookie or `Accept-Language`, and legacy `/pt`, `/en` and `/es` links redirect with a 308.
- **Machine-readable profile.** `llms.txt`, `agents.txt`, the sitemap and the JSON-LD (Person, WebSite, ProfilePage and the project list) are generated from the same data the pages use.

## Stack

| Area | Tools |
|---|---|
| App | Next.js 16 (App Router, Cache Components), React 19, TypeScript strict |
| Styling | Tailwind CSS 4, Framer Motion (`m` + `LazyMotion`) |
| 3D | three.js (WebGL, EffectComposer bloom) |
| Engine | Rust 2021, `cdylib` for `wasm32-unknown-unknown`, no wasm-bindgen |
| Hosting | Vercel, with Vercel Analytics |

## Structure

```text
app/                  routes, root layout, proxy-driven locale routing, robots, sitemap, llms.txt, agents.txt
features/             one folder per page section (hero, projects, experience, playground, scene, ...)
shared/engine/        WASM loader and flow sources (Rust or JavaScript)
shared/three/         renderer, stage, effects and reusable point systems
shared/lib/i18n/      dictionaries in locales/{pt,en,es}.ts
wasm/engine/          Rust crate: CSV pipeline, flow field, SIMD noise
scripts/build-wasm.mjs  builds both engine variants into public/wasm/
public/wasm/          prebuilt engine.wasm and engine-simd.wasm
```

## Running locally

Requires Node.js 22+.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. Production check:

```bash
pnpm lint
pnpm build
pnpm start
```

The `.wasm` files are committed, so Rust is only needed to change the engine. With the `wasm32-unknown-unknown` target installed:

```bash
rustup target add wasm32-unknown-unknown
node scripts/build-wasm.mjs
```

## Conventions

- New UI strings go into all three files in `shared/lib/i18n/locales/` with identical keys; the `Dictionary` type fails the build if they diverge.
- Import `m` from Framer Motion, never `motion`, because `LazyMotion strict` throws.
- Motion respects `prefers-reduced-motion`: the 3D scene renders a still frame and the playground skips camera moves.
- `npm run build` is the type gate; `ignoreBuildErrors` stays off.

## License

MIT © Isllan Toso Pereira
