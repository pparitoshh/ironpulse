import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getServiceClient } from '@/lib/supabase'
import { computeWeightTrend, suggestMacroAdjustment } from '@/lib/adaptiveMacros'

// Re-evaluate at most once every N days once something is pending/resolved,
// so the user isn't re-prompted every page load after dismissing.
const COOLDOWN_DAYS = 7

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const supabase = getServiceClient()
    const userId = (session.user as any).id || session.user.email

    const [{ data: profile }, { data: weighins }, { data: recentSuggestions }] = await Promise.all([
      supabase.from('user_profiles').select('target_calories, target_protein, target_carbs, target_fat').eq('user_id', userId).single(),
      supabase.from('body_measurements').select('date, weight_kg').eq('user_id', userId).not('weight_kg', 'is', null).order('date', { ascending: true }),
      supabase.from('macro_suggestions').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(1),
    ])

    const trend = computeWeightTrend((weighins || []) as any)
    const lastSuggestion = recentSuggestions?.[0] || null

    // A still-pending suggestion is always surfaced again (it needs a decision).
    if (lastSuggestion?.status === 'pending') {
      return NextResponse.json({ trend, suggestion: lastSuggestion })
    }

    // Respect a cooldown after the last resolved (accepted/dismissed) suggestion.
    if (lastSuggestion?.resolved_at) {
      const daysSince = (Date.now() - new Date(lastSuggestion.resolved_at).getTime()) / 86400000
      if (daysSince < COOLDOWN_DAYS) {
        return NextResponse.json({ trend, suggestion: null, cooldownDaysLeft: Math.ceil(COOLDOWN_DAYS - daysSince) })
      }
    }

    if (!profile || trend.insufficientData) {
      return NextResponse.json({ trend, suggestion: null })
    }

    const current = {
      calories: profile.target_calories || 0,
      protein: profile.target_protein || 0,
      carbs: profile.target_carbs || 0,
      fat: profile.target_fat || 0,
    }
    if (!current.calories) return NextResponse.json({ trend, suggestion: null })

    const computed = suggestMacroAdjustment(current, trend)
    if (!computed) return NextResponse.json({ trend, suggestion: null })

    // Persist as a pending row — this is a proposal, nothing is applied yet.
    const { data: inserted, error } = await supabase.from('macro_suggestions').insert({
      user_id: userId,
      status: 'pending',
      direction: computed.direction,
      weekly_change_kg: trend.weeklyChangeKg,
      weekly_change_pct: trend.weeklyChangePct,
      data_points: trend.dataPoints,
      span_days: trend.spanDays,
      current_calories: current.calories,
      current_protein: current.protein,
      current_carbs: current.carbs,
      current_fat: current.fat,
      suggested_calories: computed.suggested.calories,
      suggested_protein: computed.suggested.protein,
      suggested_carbs: computed.suggested.carbs,
      suggested_fat: computed.suggested.fat,
      reason: computed.reason,
    }).select().single()
    if (error) throw error

    return NextResponse.json({ trend, suggestion: inserted })
  } catch (error) {
    console.error('macro-suggestion GET error:', error)
    return NextResponse.json({ trend: null, suggestion: null, error: 'Failed to compute suggestion' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const supabase = getServiceClient()
    const userId = (session.user as any).id || session.user.email

    const body = await req.json()
    const { id, action } = body
    if (!id || !['accept', 'dismiss'].includes(action)) {
      return NextResponse.json({ error: 'id and action (accept|dismiss) required' }, { status: 400 })
    }

    const { data: suggestion } = await supabase.from('macro_suggestions').select('*').eq('id', id).eq('user_id', userId).single()
    if (!suggestion) return NextResponse.json({ error: 'Suggestion not found' }, { status: 404 })
    if (suggestion.status !== 'pending') return NextResponse.json({ error: 'Already resolved' }, { status: 409 })

    if (action === 'accept') {
      // The ONLY path that writes new target_* values: an explicit user accept.
      const { error: updateError } = await supabase.from('user_profiles').update({
        target_calories: suggestion.suggested_calories,
        target_protein: suggestion.suggested_protein,
        target_carbs: suggestion.suggested_carbs,
        target_fat: suggestion.suggested_fat,
        updated_at: new Date().toISOString(),
      }).eq('user_id', userId)
      if (updateError) throw updateError
    }

    const { data: resolved, error } = await supabase.from('macro_suggestions').update({
      status: action === 'accept' ? 'accepted' : 'dismissed',
      resolved_at: new Date().toISOString(),
    }).eq('id', id).select().single()
    if (error) throw error

    return NextResponse.json(resolved)
  } catch (error) {
    console.error('macro-suggestion POST error:', error)
    return NextResponse.json({ error: 'Failed to resolve suggestion' }, { status: 500 })
  }
}
