# Isllan Toso Pereira | Python Backend Developer · Data Engineering

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

Source code of [isllan.dev](https://isllan.dev), the portfolio of **Isllan Toso Pereira**, a Python backend developer based in Vitória, Espírito Santo, Brazil, open to full-time (CLT) or contract (PJ) roles in backend, data and automation.

> Desenvolvedor backend Python em Vitória (ES): APIs, pipelines de dados e automação de processos. Portfólio em português, inglês e espanhol em [isllan.dev](https://isllan.dev).

## About me

I build backend systems that remove manual work and make data trustworthy. At Globalsys, allocated to VixPar (Grupo Águia Branca), I ship to production:

- **Document search with RAG** that cut document lookup time for the administrative team by up to 70%.
- **REST APIs and integration jobs** on SQL Server that removed up to 80% of the manual steps in the processes they serve.
- **Medallion pipelines on Databricks**, from ingestion to consumption.
- **A KPI dashboard fix:** a shared DataFrame cache stopped out-of-memory crashes (from peaks above 4 GB to about 470 MB), and a native reader for historical months cut 30% to 40% of CPU per read. It returns exactly what the old path returns or declines and lets the old path answer, checked against all 958 real files.

Before that I ran IT infrastructure and automation at Fiat, delivered freelance automation and web projects, and led teams as a reserve officer (Brazilian Army, NPOR). I study Information Systems at UVV.

- Portfolio: [isllan.dev](https://isllan.dev)
- LinkedIn: [linkedin.com/in/isllantoso](https://www.linkedin.com/in/isllantoso)
- GitHub: [github.com/Isllanrx](https://github.com/Isllanrx)

## Selected projects

Each project on the site opens a business view (problem, solution, outcome) and a technical view (each decision, why it was made and the cost accepted).

| Project | What it solves |
|---|---|
| [GCar](https://gcar.isllan.dev) | Management system for used-car dealerships, in production: inventory, sales with trade-ins and installments, contracts signed on the phone with public verification. Each dealership's data is isolated by the database itself. |
| [Family Finance](https://financeiro.isllan.dev) | Shared household finances in production: accounts, credit cards without double counting, installments, goals, statement import and Open Finance sync. |
| V1 Trips Dashboard | KPI dashboard for a passenger transport operator, rebuilt from the old dashboard without changing a single number. |
| [Bullet](https://github.com/Isllanrx/Bullet) | Open source mod manager with atomic backups, verified updates and end-to-end encrypted group sync. |
| [status_cli](https://github.com/Isllanrx/status_cli) | Terminal status line that shows AI coding agents' usage limits and warns the agent itself before it runs out. |
| [Perseus](https://github.com/Isllanrx/Perseus) | SoundCloud archiver with resumable downloads, non-destructive playlist sync and no DRM circumvention. |

## About this repository

- **Project case studies.** Business and technical views for every project, in three languages, with live GitHub star counts read through an hourly cache.
- **Engineering Playground** (`/playground`):
  - **Data pipeline.** A 100,000 row CSV, generated in a Web Worker,, or your own file up to 64 MB, goes through Bronze, Silver and Gold in Rust/WASM. It renders as a 3D point cloud with axis scales, grid walls, floor shadow, point inspection and front, top and side camera views. Nothing leaves the browser.
  - **Benchmark.** The same flow field in JavaScript and Rust/WASM, measured live on the visitor's device.
- **One 3D scene for the whole site.** A fixed WebGL canvas anchors formations to page sections: a particle flow field in the hero, a graph of the production stack, a helix that follows the active role in the experience timeline on large screens, and a background field that tilts and speeds up with scroll. Both particle systems are simulated in Rust/WASM.
- **CPU renderer for machines without a GPU.** When WebGL has no hardware acceleration, the same flow fields are drawn by a rasterizer written in Rust/WASM with the same camera, model transforms and point shader (depth-scaled soft discs, additive blending in the dark theme). It writes an RGBA buffer that the canvas copies once per frame, adds bloom with downsampled canvas passes, and never downloads three.js.
- **SIMD128.** The engine ships as two builds: `engine.wasm` (scalar) and `engine-simd.wasm`, which processes four particles per instruction. The client loads the SIMD build when `WebAssembly.validate` accepts it, and both produce bit-identical results.
- **Clean URLs in three languages.** Portuguese, English and Spanish are served from the same paths. The proxy picks the language from the `NEXT_LOCALE` cookie or `Accept-Language`, and legacy `/pt`, `/en` and `/es` links redirect with a 308.
- **Machine-readable profile.** `llms.txt`, `agents.txt`, the sitemap and the JSON-LD (Person, WebSite, ProfilePage and the project list) are generated from the same data the pages use.
- **Accessibility.** Lighthouse scores 100 for accessibility, best practices and SEO on desktop and mobile; keyboard navigation, a skip link, focus management and WCAG AA contrast in both themes.

## Stack

| Area | Tools |
|---|---|
| App | Next.js 16 (App Router, Cache Components), React 19, TypeScript strict |
| Styling | Tailwind CSS 4, Framer Motion (`m` + `LazyMotion`) |
| 3D | three.js (WebGL, EffectComposer bloom) |
| Engine | Rust 2021, `cdylib` for `wasm32-unknown-unknown`, no wasm-bindgen |
| Data | GitHub REST API (stars, cached hourly with `use cache`) |
| Hosting | Vercel, with Vercel Analytics |

## Structure

```text
app/                  routes, root layout, proxy-driven locale routing, robots, sitemap, llms.txt, agents.txt
features/             one folder per page section (hero, projects, experience, playground, scene, ...)
features/projects/    project cards, business/technical dialog, GitHub star counts
shared/engine/        WASM loader and flow sources (Rust or JavaScript)
shared/three/         renderer, stage, effects and reusable point systems
shared/lib/i18n/      dictionaries in locales/{pt,en,es}.ts, project stories in locales/projects/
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

Optional: set `GITHUB_TOKEN` (server only) to raise the GitHub API rate limit for star counts.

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

[MITNC-1.0](LICENSE) © Isllan Toso Pereira
