import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const crate = join(root, 'wasm', 'engine')
const targetRoot = process.env.CARGO_TARGET_DIR ?? join(crate, 'target')

const variants = [
  { name: 'engine.wasm', dir: 'scalar', flags: '' },
  { name: 'engine-simd.wasm', dir: 'simd', flags: '-C target-feature=+simd128' },
]

for (const variant of variants) {
  const targetDir = join(targetRoot, variant.dir)
  const build = spawnSync(
    'cargo',
    ['build', '--release', '--target', 'wasm32-unknown-unknown', '--manifest-path', join(crate, 'Cargo.toml')],
    { stdio: 'inherit', env: { ...process.env, CARGO_TARGET_DIR: targetDir, RUSTFLAGS: variant.flags } },
  )
  if (build.status !== 0) {
    process.exit(build.status ?? 1)
  }
  const artifact = join(targetDir, 'wasm32-unknown-unknown', 'release', 'portfolio_engine.wasm')
  const output = join(root, 'public', 'wasm', variant.name)
  mkdirSync(dirname(output), { recursive: true })
  copyFileSync(artifact, output)
  process.stdout.write(`${variant.name}: ${statSync(output).size} bytes\n`)
}
