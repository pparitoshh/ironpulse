import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Providers } from './providers'
import PWA from '@/components/PWA'

// Absolute base for OG URLs so WhatsApp/Telegram/X resolve the preview image
// on every page (incl. the deployed domain, not just localhost).
const OG_BASE = 'https://ironpulse-mu.vercel.app'

export const metadata: Metadata = {
  metadataBase: new URL(OG_BASE),
  title: 'IronPulse — Your AI Gym Coach',
  description: 'AI-powered workout planner, exercise logger, and nutrition tracker',
  openGraph: {
    title: 'IronPulse — Track your gains 💪',
    description: 'AI gym coach: workout logging with every PR tracked, calorie + macro tracker, muscle-map share cards. Free, sign in with Google.',
    url: OG_BASE,
    siteName: 'IronPulse',
    type: 'website',
    images: [{ url: `${OG_BASE}/og-ironpulse.png`, width: 1200, height: 630, alt: 'IronPulse — AI gym coach: workout logging, kcal + macros, PR tracking, AI plans' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IronPulse — Track your gains 💪',
    description: 'AI gym coach: workout logging with every PR tracked, calorie + macro tracker, muscle-map share cards.',
    images: [`${OG_BASE}/og-ironpulse.png`],
  },
  manifest: '/manifest.json',
  applicationName: 'IronPulse',
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'IronPulse', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#080810',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
        <PWA />
      </body>
    </html>
  )
}
