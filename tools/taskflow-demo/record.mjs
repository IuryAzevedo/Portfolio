// Grava a demonstração da TaskFlow API (Playwright + ffmpeg) e gera MP4 e GIF em ../../assets.
// A página showcase.html faz chamadas REAIS à API, então ela precisa estar rodando:
//   cd TaskFlow-API && npm start          (porta 3000)
// ou passe TASKFLOW_DIR=<pasta do repositório> para o script subir a API sozinho.
// Uso: node record.mjs   [TARGET_SECONDS=30] [API=http://localhost:3000/api] [FRAMES=<pasta>]
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
process.env.PLAYWRIGHT_BROWSERS_PATH ??= 'D:/CLAUDE PROJECTS/.playwright-browsers'

// Reaproveita playwright e ffmpeg-static já instalados no gravador do Cardápio Digital
// (ou desta pasta, se você rodar `npm i -D playwright ffmpeg-static` aqui).
const req = (() => {
  for (const dir of [here, 'D:/CLAUDE PROJECTS/cardapio-digital/tools/demo-video']) {
    const r = createRequire(path.join(dir, 'package.json'))
    try { r.resolve('playwright'); return r } catch {}
  }
  throw new Error('Instale playwright e ffmpeg-static: npm i -D playwright ffmpeg-static')
})()
const { chromium } = req('playwright')
const ffmpeg = req('ffmpeg-static')

const API = process.env.API ?? 'http://localhost:3000/api'
const TARGET_SECONDS = Number(process.env.TARGET_SECONDS ?? 30)
const ASSETS = path.join(here, '..', '..', 'assets')
const OUT = path.join(here, 'out')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function apiUp() {
  try { return (await fetch(`${API}/health`)).ok } catch { return false }
}

let apiProc = null
if (!(await apiUp())) {
  const dir = process.env.TASKFLOW_DIR
  if (!dir) throw new Error(`API fora do ar em ${API}. Rode "npm start" no TaskFlow-API ou defina TASKFLOW_DIR.`)
  apiProc = spawn(process.execPath, ['server.js'], { cwd: dir, stdio: 'ignore', env: { ...process.env, PORT: '3000' } })
  for (let i = 0; i < 50 && !(await apiUp()); i++) await sleep(200)
  if (!(await apiUp())) throw new Error('Não consegui subir a API.')
}

const html = fs.readFileSync(path.join(here, 'showcase.html'))
const server = http.createServer((_, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(html)
})
await new Promise((r) => server.listen(5198, r))

fs.rmSync(path.join(OUT, 'raw'), { recursive: true, force: true })
fs.mkdirSync(ASSETS, { recursive: true })

const t0 = Date.now()
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: path.join(OUT, 'raw'), size: { width: 1920, height: 1080 } },
})
const page = await ctx.newPage()
page.on('pageerror', (e) => console.error('erro na página:', e.message))
await page.goto(`http://localhost:5198/?api=${encodeURIComponent(API)}`)
await page.evaluate(() => document.fonts.ready)
await sleep(500)

const tStart = Date.now()
await page.evaluate(() => window.demo.run())
const tEnd = Date.now()

const video = page.video()
await ctx.close()
await browser.close()
server.close()
apiProc?.kill()
const raw = await video.path()

const offset = (tStart - t0) / 1000
const duration = (tEnd - tStart) / 1000
const speed = Math.max(1, duration / TARGET_SECONDS)
console.log(`cena: ${duration.toFixed(1)}s → ${(duration / speed).toFixed(1)}s (velocidade ${speed.toFixed(2)}x)`)

const trim = ['-ss', offset.toFixed(2), '-t', duration.toFixed(2), '-i', raw]
const speedFilter = `setpts=PTS/${speed.toFixed(4)}`
const run = (args) => execFileSync(ffmpeg, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' })

run([...trim, '-vf', `${speedFilter},fps=30,format=yuv420p`, '-c:v', 'libx264', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', '-an', path.join(ASSETS, 'taskflow-demo.mp4')])
run([...trim, '-vf', `${speedFilter},fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle`, '-loop', '0', path.join(ASSETS, 'taskflow-demo.gif')])

if (process.env.FRAMES) {
  fs.mkdirSync(process.env.FRAMES, { recursive: true })
  run(['-i', path.join(ASSETS, 'taskflow-demo.mp4'), '-vf', 'fps=1/2,scale=960:-1', path.join(process.env.FRAMES, 'f%02d.png')])
}

for (const f of ['taskflow-demo.mp4', 'taskflow-demo.gif']) {
  console.log(`${f}: ${(fs.statSync(path.join(ASSETS, f)).size / 1024 / 1024).toFixed(1)} MB`)
}
