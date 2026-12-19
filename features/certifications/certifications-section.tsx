'use client'
import type { Dictionary } from '@/i18n/get-dictionary'
import { useId, useState } from 'react'
import { Award, ChevronDown, Clock, ExternalLink, Lightbulb } from 'lucide-react'
import { tiltGlareStyle, useTilt } from '@/shared/hooks/use-tilt'

interface Cert {
  title: string
  platform: string
  hours: string
  link?: string
  learned: string
}

function CertificationCard({ cert, t }: { cert: Cert; t: Dictionary }) {
  const { ref, style } = useTilt<HTMLDivElement>()
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <div
      ref={ref}
      style={style}
      className="group relative p-6 rounded-2xl bg-card/60 border border-border transition-colors hover:border-primary/50"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-2xl" style={tiltGlareStyle} />

      <div className="relative z-10 flex flex-col h-full [transform-style:preserve-3d]">
        <div className="flex items-start mb-4 [transform:translateZ(20px)]">
          <div className="p-2 rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
            <Award className="w-5 h-5" />
          </div>
        </div>

        <h3 className="font-bold text-lg mb-2 leading-tight group-hover:text-primary transition-colors line-clamp-2 min-h-[3.5rem] [transform:translateZ(28px)]">
          {cert.title}
        </h3>

        <div className="space-y-4 mt-auto [transform-style:preserve-3d]">
          <div className="flex flex-col gap-1 [transform:translateZ(14px)]">
            <span className="text-xs font-mono uppercase tracking-widest text-muted-foreground">{t.certifications.platformLabel}</span>
            <span className="text-sm font-semibold">{cert.platform}</span>
          </div>

          <div className="flex items-center gap-2 pt-4 border-t border-border/50 [transform:translateZ(14px)]">
            <Clock className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-tighter tabular-nums">
              {cert.hours} {t.certifications.hoursLabel}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 [transform:translateZ(14px)]">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((value) => !value)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/20 aria-expanded:bg-primary/20 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Lightbulb className="size-3.5" aria-hidden="true" />
              {t.certifications.learnedLabel}
              <ChevronDown className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {cert.link && (
              <a
                href={cert.link}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-fit items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-[opacity,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [transform:translateZ(20px)]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {t.certifications.viewCertificate}
              </a>
            )}
          </div>

          <p
            id={panelId}
            hidden={!open}
            className="border-l-2 border-primary/60 pl-3 text-sm leading-relaxed text-muted-foreground"
          >
            {cert.learned}
          </p>
        </div>
      </div>
    </div>
  )
}

export function CertificationsSection({ dict: t }: { dict: Dictionary }) {
  return (
    <section className="py-16 lg:py-24 px-6 md:px-12 lg:px-24 border-t border-border">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8 lg:mb-16">
          <h2 className="text-3xl lg:text-5xl font-bold mb-4 tracking-tight">
            {t.certifications.viewAll}
          </h2>
          <div className="w-16 lg:w-20 h-1 lg:h-1.5 bg-primary rounded-full" />
        </div>

        <div className="grid grid-cols-1 items-start md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
          {t.certifications.items.map((cert: Cert) => (
            <CertificationCard key={cert.title} cert={cert} t={t} />
          ))}
        </div>
      </div>
    </section>
  )
}
