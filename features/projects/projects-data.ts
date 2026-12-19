export interface Project {
  id: string
  github?: string
  demo?: string
  featured: boolean
  private?: boolean
}

export const SCREENSHOTS = new Set([
  'gcar',
  'gestao-financeira',
  'paulo-veiculos',
  'perseus',
  'conversor-webp',
  'blog-esporte-uvv',
  'formacao-crisma',
  'status-cli',
  'bullet',
  'elite-browser',
])

const projectsData: Project[] = [
  {
    id: 'gcar',
    demo: 'https://gcar.isllan.dev/',
    featured: true,
    private: true,
  },
  {
    id: 'elite-browser',
    featured: true,
    private: true,
  },
  {
    id: 'falconx',
    featured: true,
    private: true,
  },
  {
    id: 'gestao-financeira',
    demo: 'https://financeiro.isllan.dev/',
    featured: true,
    private: true,
  },
  {
    id: 'bullet',
    github: 'https://github.com/Isllanrx/Bullet',
    featured: true,
  },
  {
    id: 'paulo-veiculos',
    demo: 'https://www.pauloveiculo.com.br/',
    github: 'https://github.com/Isllanrx/automotive-sales-platform',
    featured: true,
  },
  {
    id: 'perseus',
    demo: 'https://perseus.isllan.dev/',
    github: 'https://github.com/Isllanrx/Perseus',
    featured: true,
  },
  {
    id: 'status-cli',
    github: 'https://github.com/Isllanrx/status_cli',
    featured: true,
  },
  {
    id: 'conversor-webp',
    demo: 'https://conversor-webp.isllan.dev/',
    github: 'https://github.com/Isllanrx/webp-converter-tool',
    featured: true,
  },
  {
    id: 'blog-esporte-uvv',
    demo: 'https://blog-esporte-uvv.isllan.dev/',
    github: 'https://github.com/Isllanrx/sports-blog',
    featured: true,
  },
  {
    id: 'dashboard-viagens',
    featured: true,
    private: true,
  },
  {
    id: 'estoquei',
    github: 'https://github.com/Isllanrx/Estoquei',
    featured: true,
  },
  {
    id: 'formacao-crisma',
    demo: 'https://meucrisma.isllan.dev/',
    github: 'https://github.com/Isllanrx/Projeto-Crisma',
    featured: true,
  },
]

const segmentRank = (p: Project) => (p.private ? 0 : p.demo ? 1 : 2)
export const hasScreenshot = (p: Project) => SCREENSHOTS.has(p.id)
const withScreenshot = projectsData.filter(hasScreenshot)
const withoutScreenshot = projectsData
  .filter((p) => !hasScreenshot(p))
  .sort((a, b) => segmentRank(a) - segmentRank(b))
export const orderedProjects = [...withScreenshot, ...withoutScreenshot]
