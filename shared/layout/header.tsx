'use client'
import type { Dictionary } from '@/i18n/get-dictionary'
import { useState, useEffect, useRef, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { X, Sun, Moon, Globe, ArrowUpRight } from 'lucide-react'
import { Github, Linkedin } from '@/shared/ui/brand-icons'
import { useTheme } from '@/shared/theme-provider'
import { type Locale } from '@/lib/i18n/translations'
import { LOCALE_COOKIE, PROFILES } from '@/shared/lib/site'
import { useRouter, usePathname } from 'next/navigation'

const locales: Locale[] = ['pt', 'en', 'es']

const subscribeNoop = () => () => {}

export function Header({ dict: t, locale }: { dict: Dictionary, locale: string }) {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false)
  const { theme, setTheme } = useTheme()
  const router = useRouter()
  const pathname = usePathname()
  const toggleRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }

  const cycleLocale = () => {
    const idx = locales.indexOf(locale as Locale)
    const next = locales[(idx + 1) % locales.length]
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
    router.refresh()
  }

  const isHome = pathname === '/' || pathname === `/${locale}` || pathname === `/${locale}/`

  const handleLogoClick = (e: React.MouseEvent) => {
    if (isHome) {
      e.preventDefault()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50)
    handleScroll()
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [isMobileMenuOpen])

  useEffect(() => {
    if (isMobileMenuOpen) {
      wasOpen.current = true
      const frame = requestAnimationFrame(() => closeRef.current?.focus())
      return () => cancelAnimationFrame(frame)
    } else if (wasOpen.current) {
      wasOpen.current = false
      toggleRef.current?.focus()
    }
  }, [isMobileMenuOpen])

  useEffect(() => {
    if (!isMobileMenuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isMobileMenuOpen])

  const trapFocus = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !drawerRef.current) return
    const focusable = drawerRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const navItems = [
    { label: t.nav.projects, href: isHome ? '#projects' : '/#projects' },
    { label: t.nav.playground, href: '/playground' },
    { label: t.nav.certifications, href: '/certifications' },
    { label: t.nav.contact, href: isHome ? '#contact' : '/#contact' },
  ]

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        isScrolled
          ? 'bg-background/80 backdrop-blur-xl backdrop-saturate-150 border-b border-border/60'
          : 'bg-transparent'
      }`}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        {t.nav.skipToContent}
      </a>
      <nav className="max-w-6xl mx-auto px-6 md:px-12 lg:px-24 py-4 flex items-center justify-between">
        <Link href="/" onClick={handleLogoClick} className="flex items-center gap-2 group">
          <div className="relative w-10 h-10 transition-transform duration-300 group-hover:scale-110">
            <Image
              src="/logo.webp"
              alt=""
              fill
              sizes="40px"
              className="object-contain"
              priority
            />
          </div>
          <span className="font-bold text-lg tracking-tighter">
            isllan<span className="text-muted-foreground">.dev</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-2">
          <ul className="flex items-center gap-0.5">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="px-3 py-2 rounded-lg text-xs font-bold uppercase tracking-wide text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-1 ml-1 border-l border-border pl-2">
            <button
              className="p-2 rounded-lg hover:bg-secondary transition-colors"
              onClick={toggleTheme}
              aria-label={t.language.themeLabel}
            >
              {mounted && theme === 'dark'
                ? <Moon className="w-4 h-4" />
                : <Sun className="w-4 h-4" />
              }
            </button>

            <button
              className="p-2 rounded-lg hover:bg-secondary transition-colors flex items-center gap-1.5"
              onClick={cycleLocale}
              aria-label={`${t.language.label}: ${locale.toUpperCase()}`}
            >
              <Globe className="w-4 h-4" />
              <span className="text-sm font-bold uppercase">{locale}</span>
            </button>
          </div>
        </div>

        <div className="md:hidden flex items-center">
          <button
            ref={toggleRef}
            className="-mr-2 grid size-11 place-items-center rounded-lg"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-menu"
          >
            <span className="relative block w-5 h-4" aria-hidden="true">
              <span
                className={`absolute left-0 top-0 h-0.5 w-5 rounded-full bg-foreground transition-transform duration-300 motion-reduce:transition-none ${
                  isMobileMenuOpen ? 'translate-y-[7px] rotate-45' : ''
                }`}
              />
              <span
                className={`absolute left-0 top-[7px] h-0.5 w-5 rounded-full bg-foreground transition-opacity duration-200 motion-reduce:transition-none ${
                  isMobileMenuOpen ? 'opacity-0' : 'opacity-100'
                }`}
              />
              <span
                className={`absolute left-0 bottom-0 h-0.5 w-5 rounded-full bg-foreground transition-transform duration-300 motion-reduce:transition-none ${
                  isMobileMenuOpen ? '-translate-y-[7px] -rotate-45' : ''
                }`}
              />
            </span>
          </button>
        </div>
      </nav>

      <div
        className={`md:hidden fixed inset-0 z-40 bg-background/60 backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none ${
          isMobileMenuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-hidden="true"
      />

      <div
        id="mobile-menu"
        ref={drawerRef}
        onKeyDown={trapFocus}
        inert={!isMobileMenuOpen}
        className={`md:hidden fixed top-0 right-0 z-50 flex h-[100dvh] w-[min(22rem,88vw)] flex-col border-l border-border bg-background/95 shadow-2xl backdrop-blur-xl duration-300 ease-out motion-reduce:transition-none ${
          isMobileMenuOpen ? 'visible translate-x-0 transition-transform' : 'invisible translate-x-full transition-[transform,visibility]'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={t.nav.openMenu}
      >
        <div className="flex h-[72px] items-center justify-between border-b border-border px-6">
          <span className="text-lg font-bold tracking-tighter">
            isllan<span className="text-muted-foreground">.dev</span>
          </span>
          <button
            ref={closeRef}
            className="-mr-2 grid size-11 place-items-center rounded-lg transition-colors hover:bg-secondary"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label={t.nav.closeMenu}
          >
            <X className="size-5" />
          </button>
        </div>

        <nav aria-label={t.nav.openMenu} className="flex-1 overflow-y-auto px-6 py-4">
          <ol>
            {navItems.map((item, index) => {
              const current = item.href === pathname
              return (
                <li key={item.href} className="border-b border-border/60 last:border-b-0">
                  <Link
                    href={item.href}
                    aria-current={current ? 'page' : undefined}
                    className={`group flex min-h-16 items-center gap-4 py-3 transition-colors ${
                      current ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                    }`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <span className="w-6 font-mono text-xs tabular-nums text-primary">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="flex-1 text-2xl font-semibold tracking-tight">{item.label}</span>
                    <ArrowUpRight
                      className={`size-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${
                        current ? 'text-primary' : 'text-muted-foreground/60'
                      }`}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              )
            })}
          </ol>
        </nav>

        <div className="border-t border-border px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
          <div className="grid grid-cols-2 gap-2">
            <button
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold transition-colors hover:bg-secondary"
              onClick={toggleTheme}
              aria-label={`${t.language.themeLabel}: ${mounted ? theme : ''}`}
            >
              {mounted && theme === 'dark' ? <Moon className="size-4" /> : <Sun className="size-4" />}
              <span className="font-mono text-xs uppercase">{mounted ? theme : ''}</span>
            </button>
            <button
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold transition-colors hover:bg-secondary"
              onClick={cycleLocale}
              aria-label={`${t.language.label}: ${locale.toUpperCase()}`}
            >
              <Globe className="size-4" />
              <span className="font-mono text-xs uppercase">{locale}</span>
            </button>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <a
              href={PROFILES.github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              className="grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Github className="size-5" />
            </a>
            <a
              href={PROFILES.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              className="grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Linkedin className="size-5" />
            </a>
          </div>
        </div>
      </div>
    </header>
  )
}
