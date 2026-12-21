import type { Dictionary } from '@/i18n/get-dictionary'
import { GraduationCap, CheckCircle2 } from 'lucide-react'

type Role = Dictionary['experience']['items'][number]

interface CompanyGroup {
  name: string
  location: string
  roles: Role[]
}

function companyName(role: Role) {
  return role.company.split(' · ')[0]
}

function employment(role: Role) {
  return role.company.split(' · ').slice(1).join(' · ')
}

function groupByCompany(roles: readonly Role[]) {
  return roles.reduce<CompanyGroup[]>((groups, role) => {
    const last = groups.at(-1)
    if (last && last.name === companyName(role)) {
      last.roles.push(role)
    } else {
      groups.push({ name: companyName(role), location: role.location, roles: [role] })
    }
    return groups
  }, [])
}

function Bullets({ role, label }: { role: Role; label: string }) {
  return (
    <>
      {role.description ? <p className="mb-2 text-sm text-muted-foreground">{role.description}</p> : null}
      <ul className="space-y-1.5 lg:space-y-2" aria-label={label}>
        {role.bullets.map((bullet: string, i: number) => (
          <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-primary mt-1 shrink-0" aria-hidden="true" />
            {bullet}
          </li>
        ))}
      </ul>
    </>
  )
}

export function ExperienceSection({ dict: t }: { dict: Dictionary }) {
  const groups = groupByCompany(t.experience.items)

  return (
    <section id="experience" className="py-12 lg:py-16 px-6 md:px-12 lg:px-24 border-t border-border scroll-mt-20">
      <div className="max-w-6xl mx-auto">
        <header className="mb-6 lg:mb-8">
          <h2 className="text-3xl lg:text-5xl font-bold tracking-tight">{t.experience.title}</h2>
        </header>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <div
            data-scene-stage="experience"
            aria-hidden="true"
            className="hidden w-full lg:sticky lg:top-24 lg:block lg:h-[70vh] lg:self-start"
          />

          <div className="space-y-8">
            <div className="space-y-8 lg:space-y-10 relative">
              <div className="absolute left-[7.5px] top-2 bottom-2 w-px bg-border hidden md:block" />

              {groups.map((group, index) => (
                <article key={group.name} data-scene-step={index} className="relative pl-0 md:pl-10">
                  <div
                    className="absolute left-0 top-2.5 w-4 h-4 rounded-full border-2 border-primary bg-background hidden md:block"
                    aria-hidden="true"
                  />

                  {group.roles.length === 1 ? (
                    <>
                      <header className="flex flex-col mb-2 lg:mb-3">
                        <span className="text-[11px] font-bold text-primary uppercase tracking-widest mb-0.5">
                          {group.roles[0].period}
                        </span>
                        <h3 className="text-lg lg:text-xl font-bold tracking-tight">{group.roles[0].title}</h3>
                        <div className="text-muted-foreground font-semibold text-sm lg:text-base">
                          {group.roles[0].company}
                        </div>
                        <div className="text-xs text-muted-foreground">{group.location}</div>
                      </header>
                      <Bullets role={group.roles[0]} label={`${group.roles[0].title} · ${group.name}`} />
                    </>
                  ) : (
                    <>
                      <header className="flex flex-col mb-4">
                        <h3 className="text-lg lg:text-xl font-bold tracking-tight">{group.name}</h3>
                        <div className="text-xs text-muted-foreground">{group.location}</div>
                      </header>
                      <ol className="space-y-6 border-l border-border pl-5">
                        {group.roles.map((role) => (
                          <li key={role.title}>
                            <span className="text-[11px] font-bold text-primary uppercase tracking-widest">
                              {role.period}
                            </span>
                            <h4 className="text-base font-bold tracking-tight">{role.title}</h4>
                            <div className="mb-2 text-sm font-semibold text-muted-foreground">{employment(role)}</div>
                            <Bullets role={role} label={`${role.title} · ${group.name}`} />
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                </article>
              ))}
            </div>

            <aside className="p-6 rounded-2xl bg-card/60 border border-border">
              <div className="flex items-center gap-2 mb-6">
                <GraduationCap className="w-5 h-5 text-primary" aria-hidden="true" />
                <h3 className="font-bold uppercase text-[11px] tracking-[0.2em]">{t.experience.education.title}</h3>
              </div>
              <ul className="space-y-6">
                {t.experience.education.items.map((item) => (
                  <li key={item.institution}>
                    <div className="text-[11px] font-bold text-primary uppercase mb-1">{item.period}</div>
                    <h4 className="text-sm font-bold leading-snug">{item.institution}</h4>
                    <div className="text-xs text-muted-foreground">{item.degree}</div>
                    {item.detail ? <div className="mt-1 text-xs text-muted-foreground">{item.detail}</div> : null}
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </div>
    </section>
  )
}
