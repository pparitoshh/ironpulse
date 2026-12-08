// make-og.mjs — builds public/og-ironpulse.png (1200×630) for link previews
// (WhatsApp/Telegram/X share cards) and the /welcome landing hero.
//
// Composes REAL app screenshots (captured via the browser during the share-promo
// build) into a 2×2 collage on the app's dark theme, with headline, feature
// chips and the signup URL. Regenerate with:  node scripts/make-og.mjs
//
// Source screenshots live in scripts/og-src/ (committed) so the layout can be
// re-composed without a live capture session.
import sharp from 'sharp'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(ROOT, 'scripts', 'og-src')
const OUT = join(ROOT, 'public', 'og-ironpulse.png')

const W = 1200, H = 630
const ORANGE = '#f97316'
const BG = '#080810'
const CARD = '#14141f'
const BORDER = '#2a2a40'
const GRAY = '#9a9ab0'

// tile geometry (2×2 grid on the right)
const TILE = 268, GAP = 16
const GRID_X = W - 44 - TILE * 2 - GAP // 604
const GRID_Y = 39
// crops are pixel regions inside the 800px-wide full-page captures (2× device scale)
const TILES = [
  { src: 'week.png',   crop: { left: 0, top: 824,  width: 800, height: 800 }, label: 'This week' },
  { src: 'share.png',  crop: { left: 0, top: 240,  width: 800, height: 800 }, label: 'Muscle map + PRs' },
  { src: 'food.png',   crop: { left: 0, top: 100,   width: 800, height: 800 }, label: 'kcal + macros' },
  { src: 'open.png',   crop: { left: 0, top: 2580, width: 800, height: 800 }, label: 'Set logging' },
]

const FONT = 'DejaVu Sans, Noto Color Emoji'

// rounded-corner mask for tiles
const mask = Buffer.from(
  `<svg width="${TILE}" height="${TILE}"><rect width="${TILE}" height="${TILE}" rx="20" ry="20" fill="#fff"/></svg>`
)

const tileBufs = []
for (const t of TILES) {
  const buf = await sharp(join(SRC, t.src))
    .extract(t.crop)
    .resize(TILE, TILE, { kernel: 'lanczos3' })
    .png().toBuffer()
  tileBufs.push(await sharp(buf).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer())
}

// text/overlay layer (SVG)
const chips = [
  ['Workout logging', 0, 0], ['kcal + macros', 1, 0],
  ['PR tracking', 0, 1], ['AI plans', 1, 1],
]
const CHIP_W = 246, CHIP_H = 54, CHIP_GAP = 14, CHIP_X = 44, CHIP_Y = 258

const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="glow" cx="18%" cy="0%" r="75%">
      <stop offset="0%" stop-color="#f97316" stop-opacity="0.14"/>
      <stop offset="55%" stop-color="#f97316" stop-opacity="0.03"/>
      <stop offset="100%" stop-color="#f97316" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="pill" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#fb923c"/>
      <stop offset="100%" stop-color="#f97316"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>

  <!-- headline -->
  <text x="46" y="106" font-family="${FONT}" font-weight="700" font-size="62"
    letter-spacing="6" fill="${ORANGE}">IRONPULSE</text>
  <text x="46" y="168" font-family="${FONT}" font-weight="700" font-size="44"
    fill="#ffffff">Track your gains 💪</text>
  <text x="46" y="212" font-family="${FONT}" font-size="20" fill="${GRAY}">
    Your AI gym coach — plan, log, eat, progress.</text>

  <!-- feature chips -->
  ${chips.map(([label, cx, cy]) => `
  <rect x="${CHIP_X + cx * (CHIP_W + CHIP_GAP)}" y="${CHIP_Y + cy * (CHIP_H + CHIP_GAP)}"
    width="${CHIP_W}" height="${CHIP_H}" rx="14" fill="${CARD}" stroke="${BORDER}" stroke-width="1.5"/>
  <circle cx="${CHIP_X + cx * (CHIP_W + CHIP_GAP) + 22}" cy="${CHIP_Y + cy * (CHIP_H + CHIP_GAP) + CHIP_H / 2}"
    r="5" fill="${ORANGE}"/>
  <text x="${CHIP_X + cx * (CHIP_W + CHIP_GAP) + 38}" y="${CHIP_Y + cy * (CHIP_H + CHIP_GAP) + CHIP_H / 2 + 6.5}"
    font-family="${FONT}" font-weight="600" font-size="19" fill="#f0f0f0">${label}</text>`).join('')}

  <!-- signup pill -->
  <rect x="46" y="406" width="392" height="62" rx="31" fill="url(#pill)"/>
  <text x="242" y="445" font-family="${FONT}" font-weight="700" font-size="24"
    fill="#080810" text-anchor="middle">ironpulse-mu.vercel.app</text>
  <text x="46" y="500" font-family="${FONT}" font-size="18" fill="${GRAY}">Free · Sign in with Google · works on your phone</text>
  <text x="46" y="530" font-family="${FONT}" font-size="16" fill="#6a6a80">HausKasse — the bills app by the same maker</text>

  <!-- tile borders + captions -->
  ${TILES.map((t, i) => {
    const x = GRID_X + (i % 2) * (TILE + GAP)
    const y = GRID_Y + Math.floor(i / 2) * (TILE + GAP)
    return `<rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" rx="20"
      fill="none" stroke="${BORDER}" stroke-width="2"/>
    <rect x="${x + 10}" y="${y + 10}" width="${t.label.length * 8.2 + 26}" height="26" rx="13"
      fill="#080810" fill-opacity="0.82"/>
    <text x="${x + 23}" y="${y + 28}" font-family="${FONT}" font-size="13"
      fill="#f97316" font-weight="600">${t.label}</text>`
  }).join('')}
</svg>`

await sharp(Buffer.from(overlay))
  .composite(tileBufs.map((buf, i) => ({
    input: buf,
    left: GRID_X + (i % 2) * (TILE + GAP),
    top: GRID_Y + Math.floor(i / 2) * (TILE + GAP),
  })))
  .png()
  .toFile(OUT)

const meta = await sharp(OUT).metadata()
console.log(`wrote ${OUT} (${meta.width}x${meta.height})`)
