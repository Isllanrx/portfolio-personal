import type { Dictionary } from '@/i18n/get-dictionary'
import { Code, GraduationCap, TrendingUp } from 'lucide-react'

export function TrustSection({ dict: t }: { dict: Dictionary }) {
  const metrics = [
    {
      icon: TrendingUp,
      value: '4+',
      label: t.trust.metrics.yearsTech,
    },
    {
      icon: Code,
      value: '50+',
      label: t.trust.metrics.projectsDelivered,
    },
    {
      icon: GraduationCap,
      value: t.trust.metrics.education,
      label: t.trust.metrics.educationDesc,
    },
  ]

  return (
    <section id="about" className="py-16 lg:py-24 px-6 md:px-12 lg:px-24 border-t border-border scroll-mt-20">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 lg:mb-12">
          <h2 className="text-3xl lg:text-5xl font-bold tracking-tight">
            {t.trust.title}
          </h2>
        </header>

        <div className="grid md:grid-cols-2 gap-8 lg:gap-12 items-center">
          <p className="text-lg lg:text-xl text-muted-foreground leading-relaxed">
            {t.trust.description}
          </p>

          <div className="grid grid-cols-3 gap-2 lg:gap-3" aria-label="Métricas profissionais">
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className="p-3 rounded-xl bg-card/80 border border-border hover:border-primary/30 flex flex-col items-center text-center shadow-sm transition-colors group"
              >
                <div className="p-2 rounded-lg bg-primary/10 group-hover:bg-primary/15 mb-2 transition-colors">
                  <metric.icon className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <div className="text-lg lg:text-xl font-bold tracking-tighter tabular-nums group-hover:text-primary transition-colors">{metric.value}</div>
                <div className="text-[8px] lg:text-[9px] font-bold text-muted-foreground uppercase tracking-widest leading-tight mt-0.5">{metric.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
