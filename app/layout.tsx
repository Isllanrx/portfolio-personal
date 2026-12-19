import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { ThemeProvider } from '@/shared/theme-provider'
import { MotionProvider } from '@/shared/ui/motion-provider'
import { CustomCursor } from '@/shared/ui/custom-cursor'
import { SceneRoot } from '@/features/scene/scene-root'
import Script from 'next/script'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
  preload: true,
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  preload: true,
})

export const metadata: Metadata = {
  metadataBase: new URL('https://isllan.dev'),
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt"
      className={`${inter.variable} ${jetbrainsMono.variable} bg-background`}
      suppressHydrationWarning
    >
      <body
        className="font-sans antialiased selection:bg-primary/30 selection:text-foreground"
        suppressHydrationWarning
      >
        <Script
          id="theme-strategy"
          src="/scripts/theme-init.js"
          strategy="beforeInteractive"
        />
        <ThemeProvider defaultTheme="dark">
          <MotionProvider>
            <SceneRoot />
            <CustomCursor />
            {children}
            {process.env.NODE_ENV === 'production' && <Analytics />}
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
