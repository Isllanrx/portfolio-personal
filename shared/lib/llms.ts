import { orderedProjects } from '@/features/projects/projects-data'
import { translations } from '@/shared/lib/i18n/translations'
import { PROFILES, SITE_URL, pageUrl } from '@/shared/lib/site'

export function buildLlmsText() {
  const t = translations.en
  const lines: string[] = [
    `# ${t.trust.title} — Backend Developer`,
    '',
    `> ${t.trust.description}`,
    '',
    `${t.hero.description} Focus: ${t.hero.role.replace(/\s*[|·]\s*/g, ', ').toLowerCase()}.`,
    '',
    '## Pages',
    '',
    `- [Portfolio](${pageUrl()}): profile, projects, stack, experience and contact. Served in Portuguese, English or Spanish from the browser language`,
    `- [Engineering Playground](${pageUrl('/playground')}): Rust compiled to WebAssembly (SIMD128) rendered with three.js; CSV Medallion pipeline and a live JS × Rust benchmark`,
    `- [Certifications](${pageUrl('/certifications')})`,
    '',
    '## Experience',
    '',
    ...t.experience.items.flatMap((item) => [
      `### ${item.title} — ${item.company} (${item.period})`,
      '',
      ...item.bullets.map((bullet) => `- ${bullet}`),
      '',
    ]),
    '## Projects',
    '',
    ...orderedProjects.map((project) => {
      const item = t.projects.items[project.id as keyof typeof t.projects.items]
      const link = project.demo ?? project.github
      const title = link ? `[${item.title}](${link})` : item.title
      const source = project.demo && project.github ? ` Source: ${project.github}.` : ''
      return `- ${title}: ${item.shortDescription} Problem: ${item.business.problem} Outcome: ${item.business.result} Stack: ${item.techStack}.${source}`
    }),
    '',
    '## Profiles',
    '',
    `- [GitHub](${PROFILES.github})`,
    `- [LinkedIn](${PROFILES.linkedin})`,
    `- [Contact](${pageUrl()}#contact)`,
    '',
    '## Optional',
    '',
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    '',
  ]
  return lines.join('\n')
}

export function llmsResponse() {
  return new Response(buildLlmsText(), {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600, s-maxage=86400',
    },
  })
}
