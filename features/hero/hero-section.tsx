import type { Dictionary } from '@/i18n/get-dictionary'
import { ArrowDown, Mail } from 'lucide-react'
import { Github, Linkedin } from '@/shared/ui/brand-icons'
import Image from 'next/image'

export function HeroSection({ dict: t }: { dict: Dictionary }) {
  return (
    <section
      data-scene-stage="hero"
      className="relative min-h-[85vh] lg:min-h-[90vh] flex flex-col justify-center px-6 md:px-12 lg:px-24 pt-24 pb-12 lg:pt-32 lg:pb-16 overflow-hidden"
    >
      <div className="max-w-6xl mx-auto w-full grid lg:grid-cols-[1fr_360px] gap-8 lg:gap-12 items-center">
        <header className="space-y-8 lg:space-y-12">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20 w-fit">
              <span className="inline-flex rounded-full h-2 w-2 bg-primary" aria-hidden="true" />
              {t.hero.available}
            </span>
            <span className="text-primary font-mono text-xs lg:text-sm tracking-[0.2em] font-bold uppercase block">
              {t.hero.role}
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-7xl font-bold tracking-tight text-balance leading-[1.1]">
              {t.hero.title} <br />
              <span className="text-primary">
                {t.hero.titleHighlight}
              </span>
            </h1>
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
          <div className="relative w-[260px] md:w-[340px] aspect-[3/4] rounded-[2.5rem] overflow-hidden border border-border bg-card shadow-[0_20px_50px_rgba(0,0,0,0.2)] group">
            <Image
              src="/me.webp"
              alt="Isllan Toso Pereira - Desenvolvedor Backend Python"
              fill
              sizes="(max-width: 768px) 260px, 340px"
              className="object-cover object-[center_18%] scale-[1.05] transition-transform duration-700 group-hover:scale-[1.1]"
              priority
              quality={100}
              style={{
                filter: 'contrast(1.04) brightness(1.02) saturate(1.04)',
                imageRendering: '-webkit-optimize-contrast'
              }}
            />
          </div>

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
        <span className="text-[10px] font-bold uppercase tracking-[0.2em]">{t.hero.scrollDown}</span>
        <ArrowDown className="w-4 h-4" aria-hidden="true" />
      </div>
    </section>
  )
}
