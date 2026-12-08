import type { Metadata } from 'next'
import WelcomeCta from './WelcomeCta'

// Public landing / share page — no auth. Shared on WhatsApp/Telegram/X, so the
// OG tags here are the point: they make the promo image the link preview.
const BASE = 'https://ironpulse-mu.vercel.app'

export const metadata: Metadata = {
  title: 'IronPulse — Track your gains 💪',
  description: 'AI gym coach: workout logging with every PR tracked, calorie + macro tracker, muscle-map share cards. Free, sign in with Google.',
  alternates: { canonical: `${BASE}/welcome` },
  openGraph: {
    title: 'IronPulse — Track your gains 💪',
    description: 'AI gym coach: workout logging with every PR tracked, calorie + macro tracker, muscle-map share cards. Free, sign in with Google.',
    url: `${BASE}/welcome`,
    siteName: 'IronPulse',
    type: 'website',
    images: [{ url: `${BASE}/og-ironpulse.png`, width: 1200, height: 630, alt: 'IronPulse — AI gym coach: workout logging, kcal + macros, PR tracking, AI plans' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IronPulse — Track your gains 💪',
    description: 'AI gym coach: workout logging with every PR tracked, calorie + macro tracker, muscle-map share cards. Free, sign in with Google.',
    images: [`${BASE}/og-ironpulse.png`],
  },
}

const FEATURES = [
  { icon: '🤖', title: 'AI workout plan', text: 'Built from your goals, level and equipment — regenerates as you progress' },
  { icon: '🏋️', title: 'Workout logging', text: 'Every set with previous, kg, reps, RPE and rest timer — PRs detected automatically' },
  { icon: '🍽️', title: 'kcal + macros', text: 'Food logger with AI macro estimation and photo scan, daily calorie ring' },
  { icon: '🏆', title: 'PR + muscle map', text: 'Personal records, progress charts and a body-silhouette heat map you can share' },
]

export default function Welcome() {
  return (
    <main className="min-h-screen flex flex-col items-center px-5 py-10" style={{ background: '#080810' }}>
      {/* Background glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[36rem] h-[36rem] rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #f97316 0%, transparent 70%)' }} />
      </div>

      <div className="relative z-10 w-full max-w-xl text-center">
        {/* Logo */}
        <h1 className="font-display text-5xl tracking-wider" style={{ color: '#f97316', lineHeight: 1 }}>
          IRON<span style={{ color: '#f0f0f0' }}>PULSE</span>
        </h1>
        <p className="mt-2 text-sm tracking-widest uppercase" style={{ color: '#9a9ab0' }}>
          Your AI Gym Coach
        </p>

        {/* Promo image as hero */}
        <img
          src="/og-ironpulse.png"
          alt="IronPulse — AI gym coach: workout logging, kcal + macros, PR tracking, AI plans"
          className="mt-6 w-full rounded-2xl"
          style={{ border: '1px solid #2a2a40' }}
        />

        {/* Feature tiles */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          {FEATURES.map(f => (
            <div key={f.title} className="p-4 rounded-2xl" style={{ background: '#0f0f1a', border: '1px solid #1c1c2e' }}>
              <div className="flex items-center gap-2">
                <span className="text-xl">{f.icon}</span>
                <span className="font-semibold text-sm" style={{ color: '#f0f0f0' }}>{f.title}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: '#9a9ab0' }}>{f.text}</p>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="mt-8">
          <WelcomeCta />
          <p className="mt-4 text-xs" style={{ color: '#6a6a80' }}>
            Free · Your data stays yours · HausKasse (the bills app) is by the same maker
          </p>
        </div>
      </div>
    </main>
  )
}
