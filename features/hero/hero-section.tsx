import type { Dictionary } from '@/i18n/get-dictionary'
import { ArrowDown, Mail } from 'lucide-react'
import { Github, Linkedin } from '@/shared/ui/brand-icons'
import { Portrait } from '@/features/hero/portrait'

export function HeroSection({ dict: t }: { dict: Dictionary }) {
  return (
    <section
      data-scene-stage="hero"
      className="relative min-h-[85vh] lg:min-h-[90vh] flex flex-col justify-center px-6 md:px-12 lg:px-24 pt-24 pb-12 lg:pt-32 lg:pb-16 overflow-hidden"
    >
      <div className="max-w-6xl mx-auto w-full grid lg:grid-cols-[1fr_360px] gap-8 lg:gap-12 items-center">
        <header className="space-y-8 lg:space-y-12">
          <div className="space-y-4">
            <span className="text-primary font-mono text-xs lg:text-sm tracking-[0.12em] lg:tracking-[0.2em] font-bold uppercase block">
              {t.hero.role}
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-balance leading-[1.08]">
              {t.hero.title} <br />
              <span className="text-primary">
                {t.hero.titleHighlight}
              </span>
            </h1>
          </div>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground lg:text-lg">{t.hero.description}</p>

          <div className="flex flex-wrap gap-3">
            <a
              href="#projects"
              className="inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[opacity,transform] hover:opacity-90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {t.hero.viewProjects}
            </a>
            <a
              href="#contact"
              className="inline-flex h-11 items-center rounded-xl border border-border px-6 text-sm font-semibold transition-[background-color,transform] hover:bg-secondary active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {t.hero.getInTouch}
            </a>
          </div>

          <nav className="hidden lg:flex gap-6" aria-label="Redes sociais">
            <a
              href="https://github.com/Isllanrx"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary transition-all p-2 rounded-lg hover:bg-secondary active:scale-90"
              aria-label="GitHub de Isllan Toso"
            >
              <Github className="w-6 h-6" />
            </a>
            <a
              href="https://linkedin.com/in/isllantoso"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary transition-all p-2 rounded-lg hover:bg-secondary active:scale-90"
              aria-label="LinkedIn de Isllan Toso"
            >
              <Linkedin className="w-6 h-6" />
            </a>
            <a
              href="mailto:isllan.toso79@gmail.com"
              className="text-muted-foreground hover:text-primary transition-all p-2 rounded-lg hover:bg-secondary active:scale-90"
              aria-label="Enviar e-mail para Isllan Toso"
            >
              <Mail className="w-6 h-6" />
            </a>
          </nav>
        </header>

        <div className="relative flex flex-col items-center lg:block">
          <Portrait alt="Isllan Toso Pereira - Desenvolvedor Backend Python" />

          <nav className="flex lg:hidden gap-8 mt-12" aria-label="Redes sociais mobile">
            <a
              href="https://github.com/Isllanrx"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary transition-all p-3 rounded-xl bg-secondary/50 active:scale-90"
              aria-label="GitHub de Isllan Toso"
            >
              <Github className="w-6 h-6" />
            </a>
            <a
              href="https://linkedin.com/in/isllantoso"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary transition-all p-3 rounded-xl bg-secondary/50 active:scale-90"
              aria-label="LinkedIn de Isllan Toso"
            >
              <Linkedin className="w-6 h-6" />
            </a>
            <a
              href="mailto:isllan.toso79@gmail.com"
              className="text-muted-foreground hover:text-primary transition-all p-3 rounded-xl bg-secondary/50 active:scale-90"
              aria-label="Enviar e-mail para Isllan Toso"
            >
              <Mail className="w-6 h-6" />
            </a>
          </nav>
        </div>
      </div>

      <div className="absolute bottom-8 md:bottom-12 left-1/2 -translate-x-1/2 hidden md:flex flex-col items-center gap-2 text-muted-foreground z-10">
        <span className="text-[11px] font-bold uppercase tracking-[0.2em]">{t.hero.scrollDown}</span>
        <ArrowDown className="w-4 h-4" aria-hidden="true" />
      </div>
    </section>
  )
}
