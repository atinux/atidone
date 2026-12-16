import type { Ref } from 'vue'

interface FxPalette {
  primary: string
  ink: string
  surface: string
  muted: string
  error: string
  isDark: boolean
}

interface Vec3 {
  x: number
  y: number
  z: number
}

interface CubeParticle {
  kind: 'cube'
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rx: number
  ry: number
  rz: number
  vrx: number
  vry: number
  vrz: number
  age: number
  life: number
  fillMain: string
  fillShade: string
  stroke: string
}

interface ShardParticle {
  kind: 'shard'
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  rot: number
  vrot: number
  age: number
  life: number
  fill: string
  stroke: string
}

interface SlashEffect {
  kind: 'slash'
  x1: number
  y1: number
  x2: number
  y2: number
  age: number
  life: number
  primary: string
  ink: string
  core: string
}

interface StampEffect {
  kind: 'stamp'
  x: number
  y: number
  w: number
  h: number
  age: number
  life: number
  primary: string
  ink: string
}

interface ImpactEffect {
  kind: 'impact'
  x: number
  y: number
  w: number
  h: number
  age: number
  life: number
  primary: string
  ink: string
  surface: string
}

interface ErrorEffect {
  kind: 'error'
  x: number
  y: number
  w: number
  h: number
  age: number
  life: number
  error: string
  ink: string
}

type ActiveEffect = CubeParticle | ShardParticle | SlashEffect | StampEffect | ImpactEffect | ErrorEffect

// Unit cube geometry for projected 3D Yutapon cel-shaded rubble
const CUBE_VERTS: readonly Vec3[] = [
  { x: -0.5, y: -0.5, z: -0.5 },
  { x: 0.5, y: -0.5, z: -0.5 },
  { x: 0.5, y: 0.5, z: -0.5 },
  { x: -0.5, y: 0.5, z: -0.5 },
  { x: -0.5, y: -0.5, z: 0.5 },
  { x: 0.5, y: -0.5, z: 0.5 },
  { x: 0.5, y: 0.5, z: 0.5 },
  { x: -0.5, y: 0.5, z: 0.5 }
]

const CUBE_FACES: readonly [number, number, number, number][] = [
  [0, 1, 2, 3],
  [5, 4, 7, 6],
  [4, 0, 3, 7],
  [1, 5, 6, 2],
  [4, 5, 1, 0],
  [3, 2, 6, 7]
]

let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let canvasLeft = 0
let canvasTop = 0
let canvasWidth = 0
let canvasHeight = 0
let rafId = 0
let lastTime = 0
const effects: ActiveEffect[] = []

let audioCtx: AudioContext | null = null
let noiseBuffer: AudioBuffer | null = null
let audioUnlockWired = false

function prefersReducedMotion(): boolean {
  if (!import.meta.client) return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readPalette(): FxPalette {
  const root = document.documentElement
  const styles = getComputedStyle(root)
  const isDark = root.classList.contains('dark')
  return {
    primary: styles.getPropertyValue('--ui-primary').trim() || '#f59e0b',
    ink: styles.getPropertyValue('--ui-border-inverted').trim() || (isDark ? '#e7e3da' : '#141311'),
    surface: styles.getPropertyValue('--ui-bg-elevated').trim() || (isDark ? '#161513' : '#ffffff'),
    muted: styles.getPropertyValue('--ui-bg-muted').trim() || (isDark ? '#24221f' : '#ebe7dd'),
    error: styles.getPropertyValue('--ui-error').trim() || '#ef4444',
    isDark
  }
}

function ensureCanvas(): CanvasRenderingContext2D | null {
  if (!import.meta.client) return null
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60;'
    document.body.appendChild(canvas)
    ctx = canvas.getContext('2d')
    window.addEventListener('resize', resizeCanvas, { passive: true })
    window.visualViewport?.addEventListener('resize', resizeCanvas, { passive: true })
    window.visualViewport?.addEventListener('scroll', resizeCanvas, { passive: true })
  }
  resizeCanvas()
  return ctx
}

function resizeCanvas() {
  if (!canvas || !ctx) return
  const rect = canvas.getBoundingClientRect()
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvasLeft = rect.left
  canvasTop = rect.top
  canvasWidth = Math.max(1, rect.width)
  canvasHeight = Math.max(1, rect.height)
  const w = Math.round(canvasWidth * dpr)
  const h = Math.round(canvasHeight * dpr)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  ctx.setTransform(dpr, 0, 0, dpr, -canvasLeft * dpr, -canvasTop * dpr)
}

function startLoop() {
  if (!ensureCanvas() || rafId) return
  lastTime = performance.now()
  rafId = requestAnimationFrame(tick)
}

function rotatePoint(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cx = Math.cos(rx)
  const sx = Math.sin(rx)
  const cy = Math.cos(ry)
  const sy = Math.sin(ry)
  const cz = Math.cos(rz)
  const sz = Math.sin(rz)

  const y1 = v.y * cx - v.z * sx
  const z1 = v.y * sx + v.z * cx
  const x2 = v.x * cy + z1 * sy
  const z2 = -v.x * sy + z1 * cy
  const x3 = x2 * cz - y1 * sz
  const y3 = x2 * sz + y1 * cz
  return { x: x3, y: y3, z: z2 }
}

function drawCube(c: CanvasRenderingContext2D, p: CubeParticle) {
  const t = p.age / p.life
  const scale = t < 0.15 ? 0.6 + (t / 0.15) * 0.45 : Math.max(0, 1 - Math.pow((t - 0.15) / 0.85, 2.2))
  const size = p.size * scale
  if (size < 1) return

  const projected = CUBE_VERTS.map((v) => {
    const r = rotatePoint(v, p.rx, p.ry, p.rz)
    const perspective = 3.2 / (3.2 - r.z)
    return {
      x: p.x + r.x * size * perspective,
      y: p.y + r.y * size * perspective,
      z: r.z
    }
  })

  const visibleFaces = CUBE_FACES.map((face) => {
    const a = projected[face[0]]!
    const b = projected[face[1]]!
    const d = projected[face[2]]!
    const cross = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x)
    const avgZ = (a.z + b.z + d.z + projected[face[3]]!.z) / 4
    return { face, cross, avgZ }
  })
    .filter(f => f.cross > 0)
    .sort((a, b) => a.avgZ - b.avgZ)

  c.lineWidth = 1.5
  c.lineJoin = 'miter'
  c.strokeStyle = p.stroke

  for (let i = 0; i < visibleFaces.length; i++) {
    const { face } = visibleFaces[i]!
    const p0 = projected[face[0]]!
    const p1 = projected[face[1]]!
    const p2 = projected[face[2]]!
    const p3 = projected[face[3]]!
    c.beginPath()
    c.moveTo(p0.x, p0.y)
    c.lineTo(p1.x, p1.y)
    c.lineTo(p2.x, p2.y)
    c.lineTo(p3.x, p3.y)
    c.closePath()
    c.fillStyle = i === visibleFaces.length - 1 ? p.fillMain : p.fillShade
    c.fill()
    c.stroke()
  }
}

function drawShard(c: CanvasRenderingContext2D, p: ShardParticle) {
  const t = p.age / p.life
  const scale = Math.max(0, 1 - Math.pow(t, 2))
  if (scale <= 0.05) return

  c.save()
  c.translate(p.x, p.y)
  c.rotate(p.rot)
  c.scale(scale, scale)
  c.fillStyle = p.fill
  c.strokeStyle = p.stroke
  c.lineWidth = 1.5
  c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
  c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h)
  c.restore()
}

function drawSlash(c: CanvasRenderingContext2D, s: SlashEffect) {
  const t = s.age / s.life
  const head = 1 - Math.pow(1 - Math.min(1, t * 1.45), 3)
  const tail = Math.pow(Math.max(0, (t - 0.14) / 0.86), 2.2)
  if (head <= tail) return

  const dx = s.x2 - s.x1
  const dy = s.y2 - s.y1
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len

  const hx = s.x1 + dx * head
  const hy = s.y1 + dy * head
  const tx = s.x1 + dx * tail
  const ty = s.y1 + dy * tail
  const mx = tx + (hx - tx) * 0.65
  const my = ty + (hy - ty) * 0.65
  const halfWidth = (1 - t) * 4.5 + 1

  c.save()
  c.beginPath()
  c.moveTo(tx, ty)
  c.lineTo(mx + nx * halfWidth, my + ny * halfWidth)
  c.lineTo(hx, hy)
  c.lineTo(mx - nx * halfWidth, my - ny * halfWidth)
  c.closePath()
  c.fillStyle = s.primary
  c.fill()
  c.strokeStyle = s.ink
  c.lineWidth = 1.25
  c.stroke()

  // Crisp inner glint
  c.beginPath()
  c.moveTo(tx + (hx - tx) * 0.25, ty + (hy - ty) * 0.25)
  c.lineTo(hx, hy)
  c.strokeStyle = s.core
  c.lineWidth = Math.max(1, halfWidth * 0.45)
  c.stroke()

  // Brief cross-glint near the blade tip
  if (t > 0.2 && t < 0.72) {
    const spark = Math.sin(((t - 0.2) / 0.52) * Math.PI) * 10
    c.beginPath()
    c.moveTo(hx - nx * spark, hy - ny * spark)
    c.lineTo(hx + nx * spark, hy + ny * spark)
    c.strokeStyle = s.primary
    c.lineWidth = 1.5
    c.stroke()
  }
  c.restore()
}

function drawStamp(c: CanvasRenderingContext2D, s: StampEffect) {
  const t = s.age / s.life
  const easeOut = 1 - Math.pow(1 - Math.min(1, t * 1.4), 3)
  const fade = t > 0.55 ? Math.max(0, 1 - (t - 0.55) / 0.45) : 1

  // Subtle amber wash that snaps out quickly
  if (t < 0.45) {
    c.save()
    c.globalAlpha = (1 - t / 0.45) * 0.16
    c.fillStyle = s.primary
    c.fillRect(s.x, s.y + 1, s.w, s.h - 2)
    c.restore()
  }

  // Left and right brutalist lock-in brackets snapping inward onto the new row
  const inset = (1 - easeOut) * 12
  const arm = 8
  c.save()
  c.globalAlpha = fade
  c.strokeStyle = s.ink
  c.lineWidth = 2
  c.beginPath()
  // Left bracket
  c.moveTo(s.x - inset + arm, s.y + 3)
  c.lineTo(s.x - inset, s.y + 3)
  c.lineTo(s.x - inset, s.y + s.h - 3)
  c.lineTo(s.x - inset + arm, s.y + s.h - 3)
  // Right bracket
  c.moveTo(s.x + s.w + inset - arm, s.y + 3)
  c.lineTo(s.x + s.w + inset, s.y + 3)
  c.lineTo(s.x + s.w + inset, s.y + s.h - 3)
  c.lineTo(s.x + s.w + inset - arm, s.y + s.h - 3)
  c.stroke()

  // Crisp amber scanline along the bottom rule
  const head = Math.min(1, t * 1.65)
  const tail = Math.max(0, (t - 0.25) / 0.75)
  if (head > tail) {
    c.strokeStyle = s.primary
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(s.x + s.w * tail, s.y + s.h)
    c.lineTo(s.x + s.w * head, s.y + s.h)
    c.stroke()
  }
  c.restore()
}

function drawImpact(c: CanvasRenderingContext2D, e: ImpactEffect) {
  const t = e.age / e.life

  // 2-frame brutalist impact outline on the card (0 - 140ms)
  if (e.age < 140) {
    const frame = e.age < 70 ? 0 : 1
    c.save()
    c.lineWidth = frame === 0 ? 3 : 2
    c.strokeStyle = frame === 0 ? e.primary : e.ink
    c.strokeRect(e.x - 1, e.y - 1, e.w + 2, e.h + 2)

    const tickLen = frame === 0 ? 14 : 9
    const gap = frame === 0 ? 6 : 10
    c.beginPath()
    c.moveTo(e.x - gap, e.y - gap)
    c.lineTo(e.x - gap - tickLen, e.y - gap - tickLen)
    c.moveTo(e.x + e.w + gap, e.y - gap)
    c.lineTo(e.x + e.w + gap + tickLen, e.y - gap - tickLen)
    c.moveTo(e.x - gap, e.y + e.h + gap)
    c.lineTo(e.x - gap - tickLen, e.y + e.h + gap + tickLen)
    c.moveTo(e.x + e.w + gap, e.y + e.h + gap)
    c.lineTo(e.x + e.w + gap + tickLen, e.y + e.h + gap + tickLen)
    c.strokeStyle = frame === 0 ? e.ink : e.primary
    c.lineWidth = 2
    c.stroke()
    c.restore()
  }

  // Stark mono "ALL CLEAR" stamp above the card
  const enter = Math.min(1, e.age / 90)
  const exit = t > 0.75 ? Math.max(0, 1 - (t - 0.75) / 0.25) : 1
  const overshoot = enter < 1 ? 0.92 + Math.sin(enter * Math.PI * 0.7) * 0.14 : 1
  const stampY = e.y - 14 - (1 - exit) * 8

  c.save()
  c.globalAlpha = exit
  c.translate(e.x + e.w / 2, stampY)
  c.scale(overshoot, overshoot)
  c.font = '700 11px "JetBrains Mono", monospace'
  const label = 'ALL CLEAR'
  const metrics = c.measureText(label)
  const bw = Math.ceil(metrics.width) + 20
  const bh = 24
  const bx = -bw / 2
  const by = -bh / 2

  c.fillStyle = e.ink
  c.fillRect(bx + 3, by + 3, bw, bh)

  c.fillStyle = e.primary
  c.fillRect(bx, by, bw, bh)
  c.strokeStyle = e.ink
  c.lineWidth = 1.5
  c.strokeRect(bx, by, bw, bh)

  c.fillStyle = '#11100e'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(label, 0, 0.5)
  c.restore()
}

function drawError(c: CanvasRenderingContext2D, e: ErrorEffect) {
  const t = e.age / e.life
  const fade = Math.max(0, 1 - Math.pow(t, 1.6))
  // 3-step dry horizontal mechanical reject jitter (±3px -> 0)
  const jitter = Math.sin(t * Math.PI * 5) * 3.5 * (1 - t)
  const x = e.x + jitter

  c.save()
  c.globalAlpha = fade * 0.14
  c.fillStyle = e.error
  c.fillRect(x, e.y, e.w, e.h)

  c.globalAlpha = fade
  c.strokeStyle = e.error
  c.lineWidth = 2
  c.strokeRect(x, e.y, e.w, e.h)

  // Corner reject ticks
  const tick = 6
  c.strokeStyle = e.ink
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(x - 4, e.y - 4)
  c.lineTo(x - 4 - tick, e.y - 4)
  c.moveTo(x + e.w + 4, e.y + e.h + 4)
  c.lineTo(x + e.w + 4 + tick, e.y + e.h + 4)
  c.stroke()
  c.restore()
}

function tick(now: number) {
  const dt = Math.min(32, now - lastTime)
  lastTime = now
  const dtSec = dt / 1000

  if (ctx && canvas) {
    ctx.clearRect(canvasLeft, canvasTop, canvasWidth, canvasHeight)

    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i]!
      fx.age += dt
      if (fx.age >= fx.life) {
        effects.splice(i, 1)
        continue
      }

      if (fx.kind === 'cube') {
        fx.vy += 860 * dtSec
        fx.x += fx.vx * dtSec
        fx.y += fx.vy * dtSec
        fx.rx += fx.vrx * dtSec
        fx.ry += fx.vry * dtSec
        fx.rz += fx.vrz * dtSec
        drawCube(ctx, fx)
      }
      else if (fx.kind === 'shard') {
        fx.vy += 960 * dtSec
        fx.x += fx.vx * dtSec
        fx.y += fx.vy * dtSec
        fx.rot += fx.vrot * dtSec
        drawShard(ctx, fx)
      }
      else if (fx.kind === 'slash') {
        drawSlash(ctx, fx)
      }
      else if (fx.kind === 'stamp') {
        drawStamp(ctx, fx)
      }
      else if (fx.kind === 'impact') {
        drawImpact(ctx, fx)
      }
      else if (fx.kind === 'error') {
        drawError(ctx, fx)
      }
    }
  }

  if (effects.length > 0) {
    rafId = requestAnimationFrame(tick)
  }
  else {
    rafId = 0
  }
}

// --- Zero-dependency Web Audio mechanical-industrial synth ---

function getAudioContext(): AudioContext | null {
  if (!import.meta.client) return null
  try {
    if (!audioCtx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      audioCtx = new Ctor()
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume()
    }
    return audioCtx
  }
  catch {
    return null
  }
}

function wireAudioUnlock() {
  if (!import.meta.client || audioUnlockWired) return
  audioUnlockWired = true
  const unlock = () => {
    getAudioContext()
  }
  window.addEventListener('pointerdown', unlock, { once: true, passive: true })
  window.addEventListener('keydown', unlock, { once: true, passive: true })
}

function getNoiseBuffer(ac: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ac.sampleRate) {
    return noiseBuffer
  }
  const length = Math.floor(ac.sampleRate * 0.16)
  const buf = ac.createBuffer(1, length, ac.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }
  noiseBuffer = buf
  return buf
}

function playAddSound() {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime

  // Mechanical typewriter stamp: dry low-mid punch + crisp high key click
  const punch = ac.createOscillator()
  punch.type = 'triangle'
  punch.frequency.setValueAtTime(210, now)
  punch.frequency.exponentialRampToValueAtTime(98, now + 0.045)
  const pGain = ac.createGain()
  pGain.gain.setValueAtTime(0.001, now)
  pGain.gain.linearRampToValueAtTime(0.14, now + 0.004)
  pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055)
  punch.connect(pGain).connect(ac.destination)
  punch.start(now)
  punch.stop(now + 0.06)

  const noise = ac.createBufferSource()
  noise.buffer = getNoiseBuffer(ac)
  const bp = ac.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.setValueAtTime(2.4, now)
  bp.frequency.setValueAtTime(2200, now)
  const nGain = ac.createGain()
  nGain.gain.setValueAtTime(0.001, now)
  nGain.gain.linearRampToValueAtTime(0.09, now + 0.002)
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022)
  noise.connect(bp).connect(nGain).connect(ac.destination)
  noise.start(now)
  noise.stop(now + 0.026)
}

function playOptimisticAddSound() {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime

  // Smooth, buoyant upward glide for instant optimistic insert (no harsh noise transient)
  const osc = ac.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(280, now)
  osc.frequency.exponentialRampToValueAtTime(440, now + 0.095)
  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.001, now)
  gain.gain.linearRampToValueAtTime(0.11, now + 0.016)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13)
  osc.connect(gain).connect(ac.destination)
  osc.start(now)
  osc.stop(now + 0.14)

  const overtone = ac.createOscillator()
  overtone.type = 'triangle'
  overtone.frequency.setValueAtTime(560, now)
  overtone.frequency.exponentialRampToValueAtTime(660, now + 0.085)
  const lp = ac.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(1400, now)
  const oGain = ac.createGain()
  oGain.gain.setValueAtTime(0.001, now)
  oGain.gain.linearRampToValueAtTime(0.035, now + 0.018)
  oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
  overtone.connect(lp).connect(oGain).connect(ac.destination)
  overtone.start(now)
  overtone.stop(now + 0.12)
}

function playConfirmSound() {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime

  // Whisper-quiet lock-in ping when an optimistic todo confirms on the server
  const osc = ac.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(880, now)
  osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.035)
  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.001, now)
  gain.gain.linearRampToValueAtTime(0.048, now + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055)
  osc.connect(gain).connect(ac.destination)
  osc.start(now)
  osc.stop(now + 0.06)
}

function playCompleteSound() {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime

  // 1. Crisp blade/paper slash transient (high-pass noise sweep)
  const noise = ac.createBufferSource()
  noise.buffer = getNoiseBuffer(ac)
  const hp = ac.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.setValueAtTime(2800, now)
  hp.frequency.exponentialRampToValueAtTime(6400, now + 0.035)
  const nGain = ac.createGain()
  nGain.gain.setValueAtTime(0.001, now)
  nGain.gain.linearRampToValueAtTime(0.11, now + 0.004)
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042)
  noise.connect(hp).connect(nGain).connect(ac.destination)
  noise.start(now)
  noise.stop(now + 0.048)

  // 2. Dry mechanical switch latch + subtle fifth harmonic click
  const osc = ac.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(520, now + 0.008)
  osc.frequency.exponentialRampToValueAtTime(780, now + 0.055)
  const lp = ac.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(2600, now)
  const oGain = ac.createGain()
  oGain.gain.setValueAtTime(0.001, now + 0.008)
  oGain.gain.linearRampToValueAtTime(0.14, now + 0.014)
  oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095)
  osc.connect(lp).connect(oGain).connect(ac.destination)
  osc.start(now + 0.008)
  osc.stop(now + 0.1)
}

function playUncheckSound() {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime

  const osc = ac.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(260, now)
  osc.frequency.exponentialRampToValueAtTime(155, now + 0.04)
  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.001, now)
  gain.gain.linearRampToValueAtTime(0.075, now + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045)
  osc.connect(gain).connect(ac.destination)
  osc.start(now)
  osc.stop(now + 0.05)
}

function playDeleteSound() {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime

  const noise = ac.createBufferSource()
  noise.buffer = getNoiseBuffer(ac)
  const bp = ac.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.setValueAtTime(1.8, now)
  bp.frequency.setValueAtTime(1700, now)
  bp.frequency.exponentialRampToValueAtTime(420, now + 0.075)
  const nGain = ac.createGain()
  nGain.gain.setValueAtTime(0.001, now)
  nGain.gain.linearRampToValueAtTime(0.13, now + 0.005)
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085)
  noise.connect(bp).connect(nGain).connect(ac.destination)
  noise.start(now)
  noise.stop(now + 0.09)

  const drops = [
    { delay: 0, startFreq: 195, endFreq: 72, peak: 0.11 },
    { delay: 0.022, startFreq: 140, endFreq: 54, peak: 0.08 }
  ]
  for (const drop of drops) {
    const t0 = now + drop.delay
    const osc = ac.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(drop.startFreq, t0)
    osc.frequency.exponentialRampToValueAtTime(drop.endFreq, t0 + 0.055)
    const gain = ac.createGain()
    gain.gain.setValueAtTime(0.001, t0)
    gain.gain.linearRampToValueAtTime(drop.peak, t0 + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06)
    osc.connect(gain).connect(ac.destination)
    osc.start(t0)
    osc.stop(t0 + 0.065)
  }
}

function playAllClearSound() {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime

  const sub = ac.createOscillator()
  sub.type = 'sine'
  sub.frequency.setValueAtTime(120, now)
  sub.frequency.exponentialRampToValueAtTime(48, now + 0.085)
  const subGain = ac.createGain()
  subGain.gain.setValueAtTime(0.001, now)
  subGain.gain.linearRampToValueAtTime(0.16, now + 0.005)
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095)
  sub.connect(subGain).connect(ac.destination)
  sub.start(now)
  sub.stop(now + 0.1)

  const notes = [523.25, 783.99, 1046.5]
  notes.forEach((freq, idx) => {
    const t0 = now + idx * 0.048
    const osc = ac.createOscillator()
    osc.type = idx === 2 ? 'square' : 'triangle'
    osc.frequency.setValueAtTime(freq, t0)
    const lp = ac.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(2400, t0)
    const gain = ac.createGain()
    gain.gain.setValueAtTime(0.001, t0)
    gain.gain.linearRampToValueAtTime(idx === 2 ? 0.08 : 0.12, t0 + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.17)
    osc.connect(lp).connect(gain).connect(ac.destination)
    osc.start(t0)
    osc.stop(t0 + 0.18)
  })
}

function playErrorSound() {
  const ac = getAudioContext()
  if (!ac) return
  const now = ac.currentTime

  // Dry industrial double-pulse reject (locked latch / keycard deny)
  const pulses = [
    { delay: 0, freq: 185, dur: 0.055, peak: 0.11 },
    { delay: 0.068, freq: 138, dur: 0.075, peak: 0.12 }
  ]
  for (const p of pulses) {
    const t0 = now + p.delay
    const osc = ac.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(p.freq, t0)
    osc.frequency.exponentialRampToValueAtTime(p.freq * 0.88, t0 + p.dur)

    const lp = ac.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(720, t0)

    const gain = ac.createGain()
    gain.gain.setValueAtTime(0.001, t0)
    gain.gain.linearRampToValueAtTime(p.peak, t0 + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + p.dur)

    osc.connect(lp).connect(gain).connect(ac.destination)
    osc.start(t0)
    osc.stop(t0 + p.dur + 0.01)
  }
}

export function useBrutalistFx() {
  const fxEnabled = useState<boolean>('atidone:fx', () => true)
  const soundEnabled = useState<boolean>('atidone:sound', () => true)
  const hydrated = useState<boolean>('atidone:fx-hydrated', () => false)

  if (import.meta.client) {
    wireAudioUnlock()
    if (!hydrated.value) {
      hydrated.value = true
      try {
        const savedFx = localStorage.getItem('atidone-fx')
        if (savedFx !== null) fxEnabled.value = savedFx === '1'
        const savedSound = localStorage.getItem('atidone-sound')
        if (savedSound !== null) soundEnabled.value = savedSound === '1'
      }
      catch {
        // Ignore storage access errors in restricted browsers
      }
    }
  }

  function toggleFx() {
    fxEnabled.value = !fxEnabled.value
    if (import.meta.client) {
      try {
        localStorage.setItem('atidone-fx', fxEnabled.value ? '1' : '0')
      }
      catch {
        // Ignore
      }
    }
  }

  function toggleSound() {
    soundEnabled.value = !soundEnabled.value
    if (import.meta.client) {
      try {
        localStorage.setItem('atidone-sound', soundEnabled.value ? '1' : '0')
      }
      catch {
        // Ignore
      }
      if (soundEnabled.value) {
        playUncheckSound()
      }
    }
  }

  function triggerAdd(buttonRect: DOMRect | null, rowRect: DOMRect | null, options?: { optimistic?: boolean }) {
    if (soundEnabled.value) {
      if (options?.optimistic) {
        playOptimisticAddSound()
      }
      else {
        playAddSound()
      }
    }
    if (!import.meta.client || !fxEnabled.value || prefersReducedMotion()) return

    const palette = readPalette()

    if (rowRect && rowRect.width > 4) {
      effects.push({
        kind: 'stamp',
        x: rowRect.left,
        y: rowRect.top,
        w: rowRect.width,
        h: rowRect.height,
        age: 0,
        life: 270,
        primary: palette.primary,
        ink: palette.ink
      })
    }

    if (buttonRect) {
      const cx = buttonRect.left + buttonRect.width / 2
      const cy = buttonRect.top + 4
      const count = 4
      for (let i = 0; i < count; i++) {
        const spread = (i / (count - 1) - 0.5) * 1.1
        const angle = -Math.PI / 2 + spread
        const speed = 110 + Math.random() * 90
        effects.push({
          kind: 'shard',
          x: cx + (Math.random() - 0.5) * 18,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: 5 + Math.random() * 3,
          h: 5 + Math.random() * 3,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 10,
          age: 0,
          life: 240 + Math.random() * 80,
          fill: i % 2 === 0 ? palette.primary : palette.surface,
          stroke: palette.ink
        })
      }
    }

    startLoop()
  }

  function triggerComplete(titleRect: DOMRect | null, switchRect: DOMRect | null) {
    if (soundEnabled.value) {
      playCompleteSound()
    }
    if (!import.meta.client || !fxEnabled.value || prefersReducedMotion()) return

    const palette = readPalette()

    if (titleRect && titleRect.width > 4) {
      effects.push({
        kind: 'slash',
        x1: titleRect.left - 6,
        y1: titleRect.top + titleRect.height * 0.56,
        x2: titleRect.right + 10,
        y2: titleRect.top + titleRect.height * 0.44,
        age: 0,
        life: 210,
        primary: palette.primary,
        ink: palette.ink,
        core: palette.isDark ? '#ffffff' : palette.surface
      })
    }

    const origin = switchRect ?? titleRect
    if (origin) {
      const cx = origin.left + origin.width / 2
      const cy = origin.top + origin.height / 2
      const count = 6
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * 0.85 + (i / (count - 1)) * Math.PI * 0.7 + (Math.random() - 0.5) * 0.25
        const speed = 130 + Math.random() * 140
        const isAmber = i % 2 === 0
        effects.push({
          kind: 'cube',
          x: cx + (Math.random() - 0.5) * 10,
          y: cy + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 7 + Math.random() * 4.5,
          rx: Math.random() * Math.PI,
          ry: Math.random() * Math.PI,
          rz: Math.random() * Math.PI,
          vrx: (Math.random() - 0.5) * 12,
          vry: (Math.random() - 0.5) * 12,
          vrz: (Math.random() - 0.5) * 10,
          age: 0,
          life: 380 + Math.random() * 110,
          fillMain: isAmber ? palette.primary : palette.surface,
          fillShade: isAmber ? (palette.isDark ? '#b45309' : '#d97706') : palette.muted,
          stroke: palette.ink
        })
      }
    }

    startLoop()
  }

  function triggerConfirm() {
    if (soundEnabled.value) {
      playConfirmSound()
    }
  }

  function triggerUncheck() {
    if (soundEnabled.value) {
      playUncheckSound()
    }
  }

  function triggerDelete(rowRect: DOMRect | null) {
    if (soundEnabled.value) {
      playDeleteSound()
    }
    if (!import.meta.client || !fxEnabled.value || prefersReducedMotion() || !rowRect) return

    const palette = readPalette()
    const count = 8
    const step = rowRect.width / count

    for (let i = 0; i < count; i++) {
      const sx = rowRect.left + step * (i + 0.5)
      const sy = rowRect.top + rowRect.height * 0.5 + (Math.random() - 0.5) * 8
      const spread = (i / (count - 1) - 0.5) * 120
      effects.push({
        kind: 'shard',
        x: sx,
        y: sy,
        vx: spread + (Math.random() - 0.5) * 40,
        vy: -55 - Math.random() * 75,
        w: 7 + Math.random() * 7,
        h: 5 + Math.random() * 5,
        rot: (Math.random() - 0.5) * 0.5,
        vrot: (Math.random() - 0.5) * 9,
        age: 0,
        life: 340 + Math.random() * 100,
        fill: i === count - 1 ? palette.error : (i % 3 === 0 ? palette.muted : palette.surface),
        stroke: palette.ink
      })
    }

    startLoop()
  }

  function triggerAllClear() {
    if (soundEnabled.value) {
      playAllClearSound()
    }
    if (!import.meta.client || !fxEnabled.value || prefersReducedMotion()) return

    const cardEl = document.querySelector<HTMLElement>('[data-atidone-card]')
    if (!cardEl) return
    const rect = cardEl.getBoundingClientRect()
    const palette = readPalette()

    effects.push({
      kind: 'impact',
      x: rect.left,
      y: rect.top,
      w: rect.width,
      h: rect.height,
      age: 0,
      life: 720,
      primary: palette.primary,
      ink: palette.ink,
      surface: palette.surface
    })

    const count = 12
    for (let i = 0; i < count; i++) {
      const ratio = (i + 0.5) / count
      const x = rect.left + rect.width * ratio
      const isAmber = i % 3 !== 2
      effects.push({
        kind: 'cube',
        x,
        y: rect.top + 4,
        vx: (ratio - 0.5) * 220 + (Math.random() - 0.5) * 45,
        vy: -140 - Math.random() * 120,
        size: 8 + Math.random() * 4,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        vrx: (Math.random() - 0.5) * 11,
        vry: (Math.random() - 0.5) * 11,
        vrz: (Math.random() - 0.5) * 9,
        age: 0,
        life: 480 + Math.random() * 140,
        fillMain: isAmber ? palette.primary : palette.surface,
        fillShade: isAmber ? (palette.isDark ? '#b45309' : '#d97706') : palette.muted,
        stroke: palette.ink
      })
    }

    startLoop()
  }

  function triggerError(rect: DOMRect | null) {
    if (soundEnabled.value) {
      playErrorSound()
    }
    if (!import.meta.client || !fxEnabled.value || prefersReducedMotion() || !rect || rect.width < 4) return

    const palette = readPalette()
    effects.push({
      kind: 'error',
      x: rect.left,
      y: rect.top,
      w: rect.width,
      h: rect.height,
      age: 0,
      life: 240,
      error: palette.error,
      ink: palette.ink
    })

    startLoop()
  }

  return {
    fxEnabled,
    soundEnabled,
    toggleFx,
    toggleSound,
    triggerAdd,
    triggerConfirm,
    triggerComplete,
    triggerUncheck,
    triggerDelete,
    triggerAllClear,
    triggerError
  }
}

export function useTodoFx(todos: Ref<Todo[] | undefined>) {
  const { triggerAdd, triggerConfirm, triggerComplete, triggerUncheck, triggerDelete, triggerAllClear, triggerError } = useBrutalistFx()

  if (!import.meta.client) return

  // Form validation or server/network errors on createTodo
  watch(() => createTodo.status, (status, prev) => {
    if (status === 'error' && prev === 'pending') {
      void nextTick(() => {
        const inputEl = document.querySelector<HTMLElement>('form input[name="title"]')
          ?? document.querySelector<HTMLElement>('form')
        triggerError(inputEl?.getBoundingClientRect() ?? null)
      })
    }
  }, { flush: 'sync' })

  // Per-row toggle/delete failures
  const rowErrors = computed(() =>
    (todos.value ?? []).map(t => ({
      id: t.id,
      toggle: toggleTodo.for(t.id).error,
      del: deleteTodo.for(t.id).error
    }))
  )

  watch(rowErrors, (next, prev) => {
    if (!prev) return
    const prevById = new Map(prev.map(r => [r.id, r]))
    for (const row of next) {
      const before = prevById.get(row.id)
      const newToggleErr = row.toggle && row.toggle !== before?.toggle
      const newDeleteErr = row.del && row.del !== before?.del
      if (newToggleErr || newDeleteErr) {
        const rowId = row.id
        void nextTick(() => {
          const rowEl = document.querySelector<HTMLElement>(`[data-todo-id="${rowId}"]`)
          triggerError(rowEl?.getBoundingClientRect() ?? null)
        })
      }
    }
  })

  watch(todos, (next, prev) => {
    if (!next || !prev) return

    const prevById = new Map(prev.map(t => [t.id, t]))
    const nextById = new Map(next.map(t => [t.id, t]))

    // Track optimistic temporary items (id < 0) being swapped for confirmed server rows (id > 0)
    let replacedTempCount = 0
    for (const item of prev) {
      if (item.id < 0 && !nextById.has(item.id)) {
        replacedTempCount++
      }
    }

    // 1. Deleted rows: read DOMRect before Vue removes the <li> (flush: 'pre')
    for (const item of prev) {
      if (item.id > 0 && !nextById.has(item.id)) {
        const rowEl = document.querySelector<HTMLElement>(`[data-todo-id="${item.id}"]`)
        triggerDelete(rowEl?.getBoundingClientRect() ?? null)
      }
    }

    // 2. Completed / unchecked rows (skip rollbacks from a failed toggleTodo)
    let completedAny = false
    for (const item of next) {
      const before = prevById.get(item.id)
      if (!before || Boolean(before.completed) === Boolean(item.completed)) continue
      if (toggleTodo.for(item.id).status === 'error') continue

      if (item.completed) {
        completedAny = true
        const rowEl = document.querySelector<HTMLElement>(`[data-todo-id="${item.id}"]`)
        const titleRect = rowEl?.querySelector<HTMLElement>('span.font-medium')?.getBoundingClientRect() ?? null
        const switchRect = rowEl?.querySelector<HTMLElement>('[role="switch"]')?.getBoundingClientRect() ?? null
        triggerComplete(titleRect, switchRect)
      }
      else {
        triggerUncheck()
      }
    }

    // 3. All Clear when toggling completes the last remaining todo
    const wasAllDone = prev.length > 0 && prev.every(t => Boolean(t.completed))
    const isNowAllDone = next.length > 0 && next.every(t => Boolean(t.completed))
    if (completedAny && !wasAllDone && isNowAllDone) {
      triggerAllClear()
    }

    // 4. Added rows: ignore positive IDs confirming optimistic id < 0 or rollbacks from failed deleteTodo
    const added = next.filter(item => !prevById.has(item.id))
    let confirmedOptimistic = false
    const realAdded = added.filter((item) => {
      if (deleteTodo.for(item.id).status === 'error') return false
      if (item.id > 0 && replacedTempCount > 0) {
        replacedTempCount--
        confirmedOptimistic = true
        return false
      }
      return true
    })

    if (confirmedOptimistic) {
      triggerConfirm()
    }

    if (realAdded.length > 0) {
      const buttonRect = document.querySelector<HTMLElement>('form button[type="submit"]')?.getBoundingClientRect() ?? null
      const newest = realAdded[realAdded.length - 1]!
      const optimistic = newest.id < 0
      void nextTick(() => {
        const rowRect = document.querySelector<HTMLElement>(`[data-todo-id="${newest.id}"]`)?.getBoundingClientRect() ?? null
        triggerAdd(buttonRect, rowRect, { optimistic })
      })
    }
  }, { flush: 'pre' })
}
