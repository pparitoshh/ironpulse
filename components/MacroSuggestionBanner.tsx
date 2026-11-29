'use client'
import { useEffect, useState } from 'react'

type Suggestion = {
  id: string
  direction: 'too_fast' | 'plateau'
  reason: string
  weekly_change_pct: number
  suggested_calories: number
  suggested_protein: number
  suggested_carbs: number
  suggested_fat: number
  current_calories: number
}

/**
 * Surfaces an adaptive macro suggestion computed from real weigh-in trends.
 * Never changes anything by itself — the user must tap Accept to apply it
 * (writes through /api/macro-suggestion) or Dismiss to skip it.
 */
export default function MacroSuggestionBanner({ onApplied }: { onApplied?: () => void }) {
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    fetch('/api/macro-suggestion')
      .then(r => r.json())
      .then(d => setSuggestion(d?.suggestion?.status === 'pending' ? d.suggestion : null))
      .catch(() => {})
      .finally(() => setLoaded(true))
  }, [])

  if (!loaded || !suggestion) return null

  const tooFast = suggestion.direction === 'too_fast'
  const deltaKcal = suggestion.suggested_calories - suggestion.current_calories

  async function resolve(action: 'accept' | 'dismiss') {
    if (!suggestion) return
    setBusy(true)
    try {
      await fetch('/api/macro-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: suggestion.id, action }),
      })
      setSuggestion(null)
      if (action === 'accept') onApplied?.()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="rounded-2xl p-4 space-y-3"
      style={{ background: tooFast ? '#1a1206' : '#0f0f1a', border: `1px solid ${tooFast ? '#f59e0b' : '#3b82f6'}` }}
    >
      <div className="flex items-start gap-2">
        <span className="text-lg">{tooFast ? '⚠️' : '📉'}</span>
        <div>
          <div className="font-bold text-sm" style={{ color: tooFast ? '#f59e0b' : '#3b82f6' }}>
            {tooFast ? 'Losing weight faster than planned' : 'Weight loss has plateaued'}
          </div>
          <div className="text-xs mt-1" style={{ color: '#b4b4c8' }}>
            Trend: {suggestion.weekly_change_pct > 0 ? '+' : ''}{suggestion.weekly_change_pct}%/week.{' '}
            Suggest {deltaKcal > 0 ? '+' : ''}{deltaKcal} kcal/day → {suggestion.suggested_calories} kcal,
            {' '}P{suggestion.suggested_protein} C{suggestion.suggested_carbs} F{suggestion.suggested_fat}.
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => resolve('accept')}
          className="flex-1 py-2 rounded-xl text-sm font-bold active:scale-95 transition-all disabled:opacity-50"
          style={{ background: tooFast ? '#f59e0b' : '#3b82f6', color: '#0a0a12' }}
        >
          Accept
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => resolve('dismiss')}
          className="flex-1 py-2 rounded-xl text-sm font-bold active:scale-95 transition-all disabled:opacity-50"
          style={{ background: '#1c1c2e', color: '#f0f0f0' }}
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}
