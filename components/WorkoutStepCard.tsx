'use client'
import { useEffect, useState } from 'react'

// Pinned warmup/cooldown step INSIDE the workout flow: renders like an exercise
// card (warmup pinned first, cooldown after the last exercise), plays the video
// inline with the same youtube-nocookie embed the Sessions page uses, and marks
// the step done on today's workout log (workout_logs.warmup_done / cooldown_done).

export function useWarmCoolVideo(kind: 'warmup' | 'cooldown') {
  const [video, setVideo] = useState<any>(null)
  useEffect(() => {
    let live = true
    fetch('/api/sessions').then(r => (r.ok ? r.json() : [])).then((list: any[]) => {
      if (!live) return
      const pool = (Array.isArray(list) ? list : []).filter(s => s.type === kind)
      setVideo(pool.find(s => s.user_id) || pool[0] || null)
    }).catch(() => {})
    return () => { live = false }
  }, [kind])
  return video
}

export default function WorkoutStepCard({ kind, done, onToggleDone }: {
  kind: 'warmup' | 'cooldown'
  done: boolean
  onToggleDone: () => void
}) {
  const video = useWarmCoolVideo(kind)
  const [playing, setPlaying] = useState(false)
  if (!video) return null
  const warm = kind === 'warmup'
  const accent = warm ? '#f97316' : '#38bdf8'
  const titleColor = done ? '#4ade80' : warm ? '#fdba74' : '#7dd3fc'

  return (
    <div className="rounded-2xl overflow-hidden scroll-mt-24"
      style={{ background: '#0f0f1a', border: `2px solid ${done ? '#22c55e' : accent}` }}>
      {/* Header, same shape as an exercise card */}
      <div className="px-4 pt-3 pb-2 flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-xs uppercase tracking-widest font-bold" style={{ color: titleColor }}>
            {done ? '✓ ' : ''}{warm ? '🔥 Warmup · first step' : '❄️ Cooldown · last step'}
          </div>
          <div className="text-sm font-bold truncate mt-0.5" style={{ color: '#f0f0f0' }}>{video.title}</div>
          <div className="text-xs mt-0.5" style={{ color: '#b4b4c8' }}>
            {video.duration_min} min{video.channel ? ` · ${video.channel}` : ''}{done ? ' · done' : ''}
          </div>
        </div>
        <button onClick={onToggleDone}
          className="px-3 py-2 rounded-xl text-xs font-bold flex-shrink-0 active:scale-95 transition-all"
          style={done
            ? { background: '#22c55e', color: '#fff', boxShadow: '0 2px 0 #15803d' }
            : { background: '#1c1c2e', color: '#f0f0f0', border: '1px solid #2a2a40' }}>
          {done ? '✓ Done' : '✓ Mark done'}
        </button>
      </div>

      {/* Inline player: same iframe pattern as the Sessions page — no navigation away */}
      {video.embeddable && playing ? (
        <div className="px-3 pb-3">
          <iframe
            className="w-full aspect-video rounded-xl"
            src={`https://www.youtube-nocookie.com/embed/${video.youtube_id}?rel=0&modestbranding=1&playsinline=1&fs=1`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            title={video.title}
          />
          <div className="flex gap-2 mt-2">
            <button onClick={() => setPlaying(false)} className="flex-1 py-2 rounded-xl text-xs font-bold active:scale-95 transition-all"
              style={{ background: '#14141f', color: '#b4b4c8' }}>▲ Hide player</button>
            <button onClick={onToggleDone} className="flex-1 py-2 rounded-xl text-xs font-bold active:scale-95 transition-all"
              style={done ? { background: '#1c1c2e', color: '#f0f0f0' } : { background: 'rgba(34,197,94,0.15)', color: '#4ade80' }}>
              {done ? 'Undo done' : '✓ Done — played it'}
            </button>
          </div>
        </div>
      ) : (
        <div className="px-3 pb-3 flex gap-2">
          {video.embeddable ? (
            <button onClick={() => setPlaying(true)}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold active:scale-95 transition-all"
              style={{ background: 'rgba(249,115,22,0.14)', color: '#fb923c', border: '1px dashed rgba(249,115,22,0.5)' }}>
              ▶ Play inline
            </button>
          ) : (
            <a href={`https://www.youtube.com/watch?v=${video.youtube_id}`} target="_blank" rel="noopener noreferrer"
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-center active:scale-95 transition-all"
              style={{ background: 'rgba(249,115,22,0.14)', color: '#fb923c', border: '1px dashed rgba(249,115,22,0.5)' }}>
              ▶ Open in YouTube
            </a>
          )}
          <a href={`https://www.youtube.com/watch?v=${video.youtube_id}`} target="_blank" rel="noopener noreferrer"
            title="Open in YouTube app"
            className="px-3 py-2.5 rounded-xl text-sm font-bold active:scale-95 transition-all"
            style={{ background: '#14141f', color: '#b4b4c8' }}>↗</a>
        </div>
      )}
    </div>
  )
}
