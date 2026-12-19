'use client'
import type { Dictionary } from '@/i18n/get-dictionary'
import Image from 'next/image'
import { ExternalLink } from 'lucide-react'
import { tiltGlareStyle, useTilt } from '@/shared/hooks/use-tilt'
import { Github } from '@/shared/ui/brand-icons'
import { Badge } from '@/shared/ui/badge'
import { orderedProjects, hasScreenshot, type Project } from './projects-data'

const FRAME_CLASS =
  'relative z-10 -mx-2 -mt-2 mb-5 block overflow-hidden rounded-xl border border-border bg-muted [transform:translateZ(18px)]'

function ScreenshotFrame({ href, children }: { href?: string; children: React.ReactNode }) {
  if (!href) {
    return (
      <div aria-hidden="true" className={FRAME_CLASS}>
        {children}
      </div>
    )
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true" className={FRAME_CLASS}>
      {children}
    </a>
  )
}

function ProjectCard({ project, t, hiddenOnMobile }: { project: Project; t: Dictionary; hiddenOnMobile?: boolean }) {
  const projectTranslation = t.projects.items[project.id as keyof typeof t.projects.items]
  const { ref, style } = useTilt<HTMLElement>()

  return (
    <article
      ref={ref}
      style={style}
      className={`group p-6 rounded-2xl bg-card/60 border border-border hover:border-primary/50 transition-colors h-full flex-col shadow-sm relative ${hiddenOnMobile ? 'hidden md:flex' : 'flex'}`}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-2xl" style={tiltGlareStyle} />

      {project.private && (
        <span className="absolute top-3 right-3 z-20 text-[9px] font-bold uppercase tracking-widest text-muted-foreground bg-background/90 border border-border rounded-full px-2.5 py-1 [transform:translateZ(20px)]">
          {t.projects.privateLabel}
        </span>
      )}

      {hasScreenshot(project) && (
        <ScreenshotFrame href={project.demo ?? project.github}>
          <Image
            src={`/projects/${project.id}.webp`}
            alt=""
            width={1200}
            height={750}
            sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 92vw"
            className="aspect-[16/10] h-auto w-full object-cover object-top"
          />
        </ScreenshotFrame>
      )}

      <header className="mb-3 relative z-10 [transform:translateZ(28px)]">
        <h3 className="text-xl font-bold group-hover:text-primary transition-colors">
          {projectTranslation.title}
        </h3>
      </header>

      <p className="text-muted-foreground text-sm mb-4 leading-relaxed relative z-10 [transform:translateZ(8px)]">
        {projectTranslation.shortDescription}
      </p>

      <div className="mt-auto relative z-10 [transform-style:preserve-3d]">
        <div
          className="flex flex-nowrap gap-1 mb-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [transform:translateZ(14px)]"
          aria-label="Tecnologias utilizadas"
        >
          {projectTranslation.techStack.split(', ').map((tech: string) => (
            <Badge key={tech} variant="secondary" className="shrink-0 whitespace-nowrap px-1.5 py-0.5 text-[10px] font-medium bg-secondary/50 border-none">
              {tech}
            </Badge>
          ))}
        </div>

        <div role="group" className="flex gap-2 min-h-8 [transform:translateZ(20px)]" aria-label="Ações rápidas do projeto">
          {project.demo && (
            <a
              href={project.demo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 h-8 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-[opacity,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {t.projects.viewDemo}
            </a>
          )}
          {project.github && (
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex items-center justify-center gap-1.5 h-8 px-4 rounded-lg border border-border text-xs font-semibold hover:bg-secondary transition-[background-color,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Github className="w-3.5 h-3.5" />
              {t.projects.sourceCode}
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

export function ProjectsSection({ dict: t }: { dict: Dictionary }) {
  return (
    <section id="projects" className="py-16 lg:py-24 px-6 md:px-12 lg:px-24 border-t border-border scroll-mt-20">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8 lg:mb-12">
          <h2 className="text-3xl lg:text-5xl font-bold mb-4 tracking-tight">
            {t.projects.title}
          </h2>
          <p className="text-lg lg:text-xl text-muted-foreground max-w-2xl leading-relaxed">
            {t.projects.description}
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {orderedProjects.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              t={t}
              hiddenOnMobile={index >= 4}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
