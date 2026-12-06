// Shareable workout image (client-side canvas → PNG File for navigator.share).
// 1080x1350 (4:5, WhatsApp-friendly): the session's stats over a front+back
// body silhouette with the trained muscle groups highlighted in the app's
// orange accent, plus the app link as the CTA. Drawn on a plain <canvas> so it
// works inside the Android PWA without any native libraries.

import type { WSet } from '@/lib/strength'
import { clock } from '@/lib/strength'
import { localDate } from '@/lib/date'

export type BodyRegion =
  | 'chest' | 'shoulders' | 'back' | 'biceps' | 'triceps' | 'forearms'
  | 'abs' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'cardio'

const REGION_ALIAS: Record<string, BodyRegion> = {
  chest: 'chest', pecs: 'chest',
  shoulders: 'shoulders', delts: 'shoulders', deltoids: 'shoulders',
  back: 'back', lats: 'back', traps: 'back',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearms', forearm: 'forearms',
  abs: 'abs', core: 'abs', obliques: 'abs',
  quads: 'quads', quadriceps: 'quads',
  hamstrings: 'hamstrings',
  glutes: 'glutes',
  calves: 'calves',
  cardio: 'cardio',
}

/** Muscle group (or exercise name fallback) → body region; null when unknown. */
export function regionOf(muscle?: string | null, exerciseName?: string): BodyRegion | null {
  const m = (muscle || '').toLowerCase().trim()
  if (m) {
    if (REGION_ALIAS[m]) return REGION_ALIAS[m]
    const singular = m.replace(/s$/, '')
    if (REGION_ALIAS[singular]) return REGION_ALIAS[singular]
  }
  // Fallback: guess from the exercise name when the log has no muscle_group.
  const n = (exerciseName || '').toLowerCase()
  if (!n) return null
  if (/calf|calves/.test(n)) return 'calves'
  if (/bicep|curl/.test(n)) return 'biceps'
  if (/tricep|push[- ]?down|kickback|skull/.test(n)) return 'triceps'
  if (/shoulder|delt|overhead|lateral raise|front raise|arnold/.test(n)) return 'shoulders'
  if (/row|pull[- ]?up|chin[- ]?up|lat|deadlift|shrug|face pull|pull[- ]?over/.test(n)) return 'back'
  if (/hip thrust|glute|abduction/.test(n)) return 'glutes'
  if (/leg curl|romanian|rdl|good morning|stiff[- ]?leg/.test(n)) return 'hamstrings'
  if (/squat|leg press|lunge|leg extension|hack|step[- ]?up/.test(n)) return 'quads'
  if (/crunch|plank|abdom|leg raise|hanging/.test(n)) return 'abs'
  if (/bench|chest|push[- ]?up|fly|pec|dip/.test(n)) return 'chest'
  return null
}

/** Regions hit this session (union over all sets). */
export function trainedRegions(sets: WSet[]): Set<BodyRegion> {
  const out = new Set<BodyRegion>()
  for (const s of sets || []) {
    const r = regionOf(s.muscle_group, s.exercise_name)
    if (r) out.add(r)
  }
  return out
}

export type ShareImageInput = {
  dayName: string
  kcal: number
  minutes: number
  volumeKg: number
  setsCount: number
  exercisesCount: number
  prsCount: number
  startedAt: string | null
  endedAt: string | null
  sets: WSet[]
}

function timeLabel(minutes: number): string {
  const h = Math.floor(minutes / 60), m = minutes % 60
  return h ? `${h}h ${m}m` : `${m} min`
}

// ---------------------------------------------------------------------------
// Figure geometry. Each figure lives in a 200 x 340 space (y 4 head → y 332
// feet), mirrored across x=100 for the left half. Simple anatomical blocks:
// head, neck, torso with pecs/abs, deltoid caps, arms, legs.
// ---------------------------------------------------------------------------

type Geoms = {
  HEAD: Path2D; NECK: Path2D; TORSO: Path2D; ARM: Path2D; LEG: Path2D
  FRONT_REGIONS: { region: BodyRegion; path: Path2D }[]
  BACK_REGIONS: { region: BodyRegion; path: Path2D }[]
}

// Built lazily on first render: Path2D doesn't exist during SSR prerender.
let geomsCache: Geoms | null = null
function geoms(): Geoms {
  if (geomsCache) return geomsCache
  const ellipse = (cx: number, cy: number, rx: number, ry: number, rot = 0): Path2D => {
    const p = new Path2D()
    p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2)
    return p
  }
  const P = (d: string): Path2D => new Path2D(d)
  geomsCache = {
    HEAD: ellipse(100, 22, 14, 18),
    NECK: P('M 92 28 L 108 28 L 108 50 L 92 50 Z'),
    TORSO: P(
      'M 82 52 C 92 42 108 42 118 52 C 132 56 139 66 137 82 C 135 104 128 124 121 140 ' +
      'C 118 148 118 155 121 161 L 126 173 C 128 182 123 187 115 187 L 85 187 ' +
      'C 77 187 72 182 74 173 L 79 161 C 82 155 82 148 79 140 C 72 124 65 104 63 82 ' +
      'C 61 66 68 56 82 52 Z'
    ),
    ARM: P(
      'M 133 54 C 141 50 149 54 151 62 C 154 80 156 100 156 122 C 156 142 158 160 158 178 ' +
      'C 158 190 157 198 154 203 C 150 209 144 207 143 200 C 142 192 144 180 145 168 ' +
      'C 147 150 148 136 148 122 C 147 100 143 76 138 62 C 137 56 135 54 133 54 Z'
    ),
    LEG: P(
      'M 103 186 C 112 188 118 196 119 210 C 120 228 117 244 114 256 C 117 272 119 292 116 312 ' +
      'C 115 322 113 330 112 332 L 96 332 C 97 326 99 318 100 310 C 98 294 96 276 97 262 ' +
      'C 95 246 94 232 95 216 C 95 200 96 190 98 186 Z'
    ),
    FRONT_REGIONS: [
      { region: 'chest', path: P('M 82 62 L 99 62 L 99 100 C 93 100 85 95 80 86 C 77 78 78 68 82 62 Z') },
      { region: 'shoulders', path: ellipse(143, 69, 9, 8, -0.35) },
      { region: 'biceps', path: ellipse(147, 102, 8.5, 22, -0.12) },
      { region: 'triceps', path: ellipse(147, 102, 8.5, 22, -0.12) },
      { region: 'forearms', path: ellipse(151, 160, 7.5, 21, -0.08) },
      { region: 'abs', path: P('M 87 104 C 94 100 106 100 113 104 L 110 156 C 104 163 96 163 90 156 Z') },
      { region: 'quads', path: P('M 103 190 L 121 190 C 123 214 120 238 114 254 L 102 252 C 101 230 101 208 103 190 Z') },
      { region: 'calves', path: P('M 107 260 L 118 258 C 120 278 117 298 112 314 L 104 313 C 103 296 104 276 107 260 Z') },
    ],
    BACK_REGIONS: [
      { region: 'back', path: P(
        'M 84 60 C 92 50 108 50 116 60 C 123 66 124 78 122 92 C 119 114 113 132 107 143 ' +
        'L 93 143 C 87 132 81 114 78 92 C 76 78 77 66 84 60 Z'
      ) },
      { region: 'shoulders', path: ellipse(143, 69, 9, 8, -0.35) },
      { region: 'triceps', path: ellipse(147, 102, 8.5, 22, -0.12) },
      { region: 'forearms', path: ellipse(151, 160, 7.5, 21, -0.08) },
      { region: 'abs', path: P('M 89 148 C 95 144 105 144 111 148 L 109 170 C 104 176 96 176 91 170 Z') },
      { region: 'glutes', path: ellipse(88, 176, 12, 12, 0.1) },
      { region: 'hamstrings', path: P('M 103 192 L 121 190 C 122 212 120 236 114 254 L 103 253 C 102 232 101 212 103 192 Z') },
      { region: 'calves', path: ellipse(112, 282, 11, 26) },
    ],
  }
  return geomsCache
}

/** Draw a right-half path, then mirrored to the left across x=100. */
function drawTwice(ctx: CanvasRenderingContext2D, p: Path2D) {
  ctx.fill(p)
  ctx.stroke(p)
  ctx.save()
  ctx.translate(200, 0)
  ctx.scale(-1, 1)
  ctx.fill(p)
  ctx.stroke(p)
  ctx.restore()
}

/** Muscle-map cut lines drawn on top of the region fills. */
function drawDeco(ctx: CanvasRenderingContext2D, front: boolean) {
  ctx.strokeStyle = 'rgba(10,10,20,0.55)'
  ctx.lineWidth = 2
  ctx.beginPath()
  if (front) {
    ctx.moveTo(90, 124); ctx.lineTo(110, 124)
    ctx.moveTo(90, 140); ctx.lineTo(110, 140)
    ctx.moveTo(100, 106); ctx.lineTo(100, 158)
  } else {
    ctx.moveTo(100, 60); ctx.lineTo(100, 142)
    ctx.moveTo(82, 86); ctx.lineTo(118, 86)
    ctx.moveTo(82, 118); ctx.lineTo(118, 118)
  }
  ctx.stroke()
}

function drawFigure(ctx: CanvasRenderingContext2D, ox: number, oy: number, s: number, front: boolean, trained: Set<BodyRegion>) {
  ctx.save()
  ctx.translate(ox, oy)
  ctx.scale(s, s)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // Base body
  const bodyFill = ctx.createLinearGradient(0, 0, 0, 340)
  bodyFill.addColorStop(0, '#28283c')
  bodyFill.addColorStop(1, '#1a1a2b')
  ctx.fillStyle = bodyFill
  ctx.strokeStyle = '#5b5b7d'
  ctx.lineWidth = 2.5
  const g = geoms()
  drawTwice(ctx, g.LEG)
  drawTwice(ctx, g.ARM)
  ctx.fill(g.NECK); ctx.stroke(g.NECK)
  ctx.fill(g.TORSO); ctx.stroke(g.TORSO)
  ctx.fill(g.HEAD); ctx.stroke(g.HEAD)

  // Muscle regions: untrained ones stay dim, trained ones glow orange.
  const shapes = front ? g.FRONT_REGIONS : g.BACK_REGIONS
  ctx.lineWidth = 1.6
  ctx.fillStyle = 'rgba(255,255,255,0.055)'
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  for (const r of shapes) {
    if (trained.has(r.region)) continue
    drawTwice(ctx, r.path)
  }
  const hot = ctx.createLinearGradient(0, 50, 0, 310)
  hot.addColorStop(0, '#fdba74')
  hot.addColorStop(1, '#f97316')
  ctx.save()
  ctx.shadowColor = 'rgba(249,115,22,0.85)'
  ctx.shadowBlur = 16
  ctx.fillStyle = hot
  ctx.strokeStyle = '#ffd9b3'
  ctx.lineWidth = 2
  for (const r of shapes) {
    if (!trained.has(r.region)) continue
    drawTwice(ctx, r.path)
  }
  ctx.restore()

  drawDeco(ctx, front)
  ctx.restore()
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const FONT = `system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`

export function renderShareImage(ctx: CanvasRenderingContext2D, input: ShareImageInput) {
  const W = 1080, H = 1350

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0b0b17')
  bg.addColorStop(1, '#151526')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W / 2, 480, 60, W / 2, 480, 500)
  glow.addColorStop(0, 'rgba(249,115,22,0.13)')
  glow.addColorStop(1, 'rgba(249,115,22,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, 980)

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const setLS = (px: number) => { (ctx as any).letterSpacing = `${px}px` }
  const cText = (t: string, x: number, y: number) => {
    const w = ctx.measureText(t).width
    ctx.fillText(t, x - w / 2, y)
  }

  // Header: wordmark + date
  ctx.fillStyle = '#f97316'
  ctx.font = `800 30px ${FONT}`
  setLS(7)
  ctx.fillText('IRONPULSE', 60, 84)
  setLS(0)
  const dateLabel = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  ctx.fillStyle = '#b4b4c8'
  ctx.font = `600 26px ${FONT}`
  ctx.fillText(dateLabel, W - 60 - ctx.measureText(dateLabel).width, 84)

  // Title
  ctx.fillStyle = '#f0f0f0'
  ctx.font = `800 56px ${FONT}`
  cText('🏁 WORKOUT COMPLETE!', W / 2, 168)
  ctx.fillStyle = '#f97316'
  ctx.font = `800 50px ${FONT}`
  cText(input.dayName, W / 2, 232)

  // Body silhouettes (front + back), trained muscles highlighted
  const trained = trainedRegions(input.sets)
  const figH = 420, s = figH / 340, figW = 200 * s, gap = 90
  const startX = (W - (figW * 2 + gap)) / 2
  drawFigure(ctx, startX, 268, s, true, trained)
  drawFigure(ctx, startX + figW + gap, 268, s, false, trained)
  ctx.font = `700 22px ${FONT}`
  setLS(4)
  ctx.fillStyle = '#b4b4c8'
  cText('FRONT', startX + figW / 2, 726)
  cText('BACK', startX + figW + gap + figW / 2, 726)
  setLS(0)

  // Calories: the hero number
  ctx.fillStyle = '#b4b4c8'
  ctx.font = `700 24px ${FONT}`
  setLS(5)
  cText('CALORIES BURNED', W / 2, 784)
  setLS(0)
  const kcalStr = String(input.kcal)
  ctx.font = `800 104px ${FONT}`
  const w1 = ctx.measureText(kcalStr).width
  ctx.font = `700 42px ${FONT}`
  const w2 = ctx.measureText(' kcal').width
  const kx = (W - (w1 + w2 + 6)) / 2
  ctx.save()
  ctx.shadowColor = 'rgba(249,115,22,0.5)'
  ctx.shadowBlur = 26
  ctx.fillStyle = '#f97316'
  ctx.font = `800 104px ${FONT}`
  ctx.fillText(kcalStr, kx, 888)
  ctx.restore()
  ctx.fillStyle = '#f0f0f0'
  ctx.font = `700 42px ${FONT}`
  ctx.fillText(' kcal', kx + w1 + 6, 888)

  // Stat cards
  const cards = [
    { label: 'TIME', value: timeLabel(input.minutes), sub: `${clock(input.startedAt)} → ${clock(input.endedAt)}`, hot: false },
    { label: 'VOLUME', value: `${input.volumeKg.toLocaleString('en-US')} kg`, sub: 'weight × reps', hot: false },
    { label: 'SETS', value: String(input.setsCount), sub: `${input.exercisesCount} exercises`, hot: false },
    { label: 'PRS', value: String(input.prsCount), sub: input.prsCount ? 'new personal bests' : 'keep pushing', hot: input.prsCount > 0 },
  ]
  const cw = 470, ch = 124, gx = 22, gy = 18
  const cx0 = (W - cw * 2 - gx) / 2, cy0 = 924
  cards.forEach((c, i) => {
    const x = cx0 + (i % 2) * (cw + gx)
    const y = cy0 + Math.floor(i / 2) * (ch + gy)
    ctx.fillStyle = 'rgba(20,20,31,0.92)'
    roundRectPath(ctx, x, y, cw, ch, 24)
    ctx.fill()
    ctx.strokeStyle = '#2a2a40'
    ctx.lineWidth = 2
    roundRectPath(ctx, x, y, cw, ch, 24)
    ctx.stroke()
    ctx.fillStyle = '#b4b4c8'
    ctx.font = `700 19px ${FONT}`
    setLS(3)
    ctx.fillText(c.label, x + 26, y + 34)
    setLS(0)
    ctx.fillStyle = c.hot ? '#fbbf24' : '#f0f0f0'
    ctx.font = `800 44px ${FONT}`
    ctx.fillText(c.value, x + 26, y + 86)
    ctx.fillStyle = '#9a9ab0'
    ctx.font = `500 20px ${FONT}`
    ctx.fillText(c.sub, x + 26, y + 112)
  })

  // CTA: the selling point
  const bx = 60, by = 1210, bw = W - 120, bh = 112
  const cta = ctx.createLinearGradient(0, by, 0, by + bh)
  cta.addColorStop(0, '#fb923c')
  cta.addColorStop(1, '#ea580c')
  ctx.save()
  ctx.shadowColor = 'rgba(249,115,22,0.35)'
  ctx.shadowBlur = 30
  ctx.fillStyle = cta
  roundRectPath(ctx, bx, by, bw, bh, 30)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#ffffff'
  ctx.font = `800 36px ${FONT}`
  cText('💪 Track your workouts with IronPulse', W / 2, by + 46)
  ctx.fillStyle = '#431407'
  ctx.font = `800 32px ${FONT}`
  setLS(1)
  cText('ironpulse-mu.vercel.app', W / 2, by + 92)
  setLS(0)
}

/**
 * Render the share image and package it as a PNG File for navigator.share.
 * Also stashes a data URL on window.__ipShareImage (tests / debug preview).
 */
export async function buildWorkoutShareImage(input: ShareImageInput): Promise<{ file: File; dataUrl: string }> {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 2d context unavailable')
  renderShareImage(ctx, input)
  const dataUrl = canvas.toDataURL('image/png')
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('canvas.toBlob returned null')
  const file = new File([blob], `ironpulse-workout-${localDate()}.png`, { type: 'image/png' })
  ;(window as any).__ipShareImage = dataUrl
  return { file, dataUrl }
}

/** Final fallback when navigator.share can't take files: save the PNG locally. */
export function downloadShareImage(file: File) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
