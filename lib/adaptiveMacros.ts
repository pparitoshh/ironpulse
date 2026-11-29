// Adaptive macro suggestions: pure arithmetic on logged weigh-ins.
// No LLM involved — a trend this simple doesn't need one, and arithmetic is
// deterministic/testable, which matters for a health-adjacent feature.
//
// Design:
// 1. Smooth daily noise (water, food timing, etc.) with a trailing moving
//    average anchored at a date, rather than trusting any single weigh-in.
// 2. Compare "now" (avg of the last `shortWindowDays`) against "about a
//    week ago" (avg of the window ending `lookbackDays` earlier) to get a
//    weekly rate of change, scaled to a full week if the lookback isn't
//    exactly 7 days.
// 3. Compare that rate against a conservative lean-cut reference range.
//    Mainstream sports-nutrition guidance (Helms et al. 2014 lean-gains/cut
//    recommendations; Eric Trexler / Alan Aragon's sane-cut summaries) puts
//    a muscle-preserving cut around 0.5-1%/week for most lifters, tighter
//    (~0.3-0.7%/week) for someone already lean trying to preserve muscle —
//    which matches the 0.3-0.7% band the user asked for directly.
// 4. Never silently change anything — this module only *suggests*; the
//    caller persists a `pending` row and the user accepts/dismisses it.

export interface WeighIn {
  date: string // 'YYYY-MM-DD'
  weight_kg: number
}

export interface MacroTargets {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface WeightTrend {
  insufficientData: boolean
  reason?: string
  currentAvgKg?: number
  priorAvgKg?: number
  weeklyChangeKg?: number
  weeklyChangePct?: number // negative = losing weight
  dataPoints: number
  spanDays: number
}

export interface MacroSuggestion {
  direction: 'too_fast' | 'plateau'
  reason: string
  current: MacroTargets
  suggested: MacroTargets
  trend: WeightTrend
}

export const LEAN_CUT_MIN_PCT = 0.3 // %/week — below this, cut is effectively stalled
export const LEAN_CUT_MAX_PCT = 0.7 // %/week — above this, risk of muscle loss
const MIN_DATA_POINTS = 4
const MIN_SPAN_DAYS = 10

function dayMs(d: string) {
  return new Date(d + 'T00:00:00Z').getTime()
}

/** Dedupe same-day entries (keep the last logged), sort ascending by date. */
function normalize(weighins: WeighIn[]): WeighIn[] {
  const byDate = new Map<string, number>()
  for (const w of weighins) {
    if (w?.date && typeof w.weight_kg === 'number' && !Number.isNaN(w.weight_kg)) {
      byDate.set(w.date, w.weight_kg)
    }
  }
  return Array.from(byDate.entries())
    .map(([date, weight_kg]) => ({ date, weight_kg }))
    .sort((a, b) => dayMs(a.date) - dayMs(b.date))
}

/** Average of weigh-ins within [anchorMs - windowDays+1 days, anchorMs]. */
function windowAverage(weighins: WeighIn[], anchorMs: number, windowDays: number): number | null {
  const lo = anchorMs - (windowDays - 1) * 86400000
  const pts = weighins.filter(w => {
    const t = dayMs(w.date)
    return t >= lo && t <= anchorMs
  })
  if (pts.length === 0) return null
  return pts.reduce((s, w) => s + w.weight_kg, 0) / pts.length
}

export function computeWeightTrend(
  rawWeighins: WeighIn[],
  opts: { shortWindowDays?: number; lookbackDays?: number } = {}
): WeightTrend {
  const shortWindowDays = opts.shortWindowDays ?? 7
  const lookbackDays = opts.lookbackDays ?? 7
  const weighins = normalize(rawWeighins)

  if (weighins.length === 0) {
    return { insufficientData: true, reason: 'No weigh-ins logged yet.', dataPoints: 0, spanDays: 0 }
  }

  const spanDays = Math.round((dayMs(weighins[weighins.length - 1].date) - dayMs(weighins[0].date)) / 86400000)

  if (weighins.length < MIN_DATA_POINTS || spanDays < MIN_SPAN_DAYS) {
    return {
      insufficientData: true,
      reason: `Need at least ${MIN_DATA_POINTS} weigh-ins spanning ${MIN_SPAN_DAYS}+ days to see a real trend (have ${weighins.length} over ${spanDays} days).`,
      dataPoints: weighins.length,
      spanDays,
    }
  }

  const latestMs = dayMs(weighins[weighins.length - 1].date)
  const priorAnchorMs = latestMs - lookbackDays * 86400000

  const currentAvgKg = windowAverage(weighins, latestMs, shortWindowDays)
  // If there's nothing exactly around the lookback anchor, fall back to the
  // earliest available point so short histories still produce a (softer) signal.
  let priorAvgKg = windowAverage(weighins, priorAnchorMs, shortWindowDays)
  let effectiveLookbackDays = lookbackDays
  if (priorAvgKg == null) {
    priorAvgKg = weighins[0].weight_kg
    effectiveLookbackDays = Math.max(1, Math.round((latestMs - dayMs(weighins[0].date)) / 86400000))
  }

  if (currentAvgKg == null || priorAvgKg == null) {
    return { insufficientData: true, reason: 'Not enough recent weigh-ins.', dataPoints: weighins.length, spanDays }
  }

  const rawChangeKg = currentAvgKg - priorAvgKg
  const weeklyChangeKg = rawChangeKg * (7 / effectiveLookbackDays)
  const weeklyChangePct = (weeklyChangeKg / currentAvgKg) * 100

  return {
    insufficientData: false,
    currentAvgKg: round2(currentAvgKg),
    priorAvgKg: round2(priorAvgKg),
    weeklyChangeKg: round2(weeklyChangeKg),
    weeklyChangePct: round2(weeklyChangePct),
    dataPoints: weighins.length,
    spanDays,
  }
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}

/**
 * Redistribute a new calorie target across macros: protein stays fixed
 * (it's the priority on a cut, to preserve muscle), the delta is split
 * between carbs/fat in roughly their current ratio.
 */
function redistribute(newCalories: number, current: MacroTargets): MacroTargets {
  const protein = current.protein // unchanged — never cut protein on a cut
  const proteinKcal = protein * 4
  const remainingKcal = Math.max(0, newCalories - proteinKcal)

  const currentCarbKcal = current.carbs * 4
  const currentFatKcal = current.fat * 9
  const currentOtherKcal = currentCarbKcal + currentFatKcal
  const carbShare = currentOtherKcal > 0 ? currentCarbKcal / currentOtherKcal : 0.6

  const carbKcal = remainingKcal * carbShare
  const fatKcal = remainingKcal - carbKcal

  return {
    calories: Math.round(newCalories / 10) * 10,
    protein,
    carbs: Math.round(carbKcal / 4 / 5) * 5,
    fat: Math.round(fatKcal / 9 / 5) * 5,
  }
}

/**
 * Pure decision function: given current targets and a computed trend,
 * return a suggestion or null if the user is on-pace / data is insufficient.
 * Conservative by design — flat, modest kcal steps, never a crash diet.
 */
export function suggestMacroAdjustment(
  current: MacroTargets,
  trend: WeightTrend,
  bounds: { minPct?: number; maxPct?: number } = {}
): MacroSuggestion | null {
  if (trend.insufficientData || trend.weeklyChangePct == null) return null

  const minPct = bounds.minPct ?? LEAN_CUT_MIN_PCT
  const maxPct = bounds.maxPct ?? LEAN_CUT_MAX_PCT
  const lossRatePct = -trend.weeklyChangePct // positive = losing weight

  if (lossRatePct > maxPct) {
    // Losing faster than the sane lean-cut ceiling — risk of muscle loss.
    // Bigger overshoot -> slightly bigger (but still capped) correction.
    const overshoot = lossRatePct - maxPct
    const stepKcal = overshoot > 0.4 ? 200 : 150
    const suggested = redistribute(current.calories + stepKcal, current)
    return {
      direction: 'too_fast',
      reason: `Trending at ${lossRatePct.toFixed(2)}%/week loss, above the ${maxPct}%/week lean-cut ceiling — risking muscle loss. Suggest +${stepKcal} kcal/day.`,
      current,
      suggested,
      trend,
    }
  }

  if (lossRatePct < minPct) {
    // Plateaued, or even gaining — deficit isn't big enough.
    const shortfall = minPct - lossRatePct
    const stepKcal = shortfall > 0.4 ? 200 : 150
    const suggested = redistribute(current.calories - stepKcal, current)
    return {
      direction: 'plateau',
      reason: `Trending at ${lossRatePct.toFixed(2)}%/week loss, below the ${minPct}%/week floor — progress has stalled. Suggest -${stepKcal} kcal/day.`,
      current,
      suggested,
      trend,
    }
  }

  return null // on pace — no suggestion
}
