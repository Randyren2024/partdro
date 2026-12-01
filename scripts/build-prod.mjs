// Production build wrapper: sets NITRO_PRESET=cloudflare_pages before running
// `nuxt build`, so the output lands in dist/ (Cloudflare Pages reads that).
//
// Without the preset Nitro writes to .output/ and dist/ keeps the previous
// deploy, which looks like a successful build but ships stale HTML.
//
// Usage: node scripts/build-prod.mjs
import { spawn } from 'node:child_process'

const env = {
  ...process.env,
  NITRO_PRESET: 'cloudflare_pages',
  NODE_OPTIONS: process.env.NODE_OPTIONS || '--max-old-space-size=3584',
}

const child = spawn('npx', ['nuxt', 'build'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env,
})

child.on('exit', (code) => process.exit(code ?? 1))