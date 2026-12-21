import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { ThemeProvider } from '@/shared/theme-provider'
import { MotionProvider } from '@/shared/ui/motion-provider'
import { CustomCursor } from '@/shared/ui/custom-cursor'
import { SceneRoot } from '@/features/scene/scene-root'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'optional',
  preload: true,
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'optional',
  preload: true,
})

export const metadata: Metadata = {
  metadataBase: new URL('https://isllan.dev'),
}

const THEME_INIT = `try{var t=localStorage.getItem('theme')||'dark';if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.classList.add(t);localStorage.getItem('theme')||localStorage.setItem('theme','dark')}catch(e){}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt"
      className={`${inter.variable} ${jetbrainsMono.variable} bg-background`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body
        className="font-sans antialiased selection:bg-primary/30 selection:text-foreground"
        suppressHydrationWarning
      >
        <ThemeProvider defaultTheme="dark">
          <MotionProvider>
            <SceneRoot />
            <CustomCursor />
            {children}
            {process.env.VERCEL && <Analytics />}
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
