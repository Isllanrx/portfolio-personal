import type { Dictionary } from '@/i18n/get-dictionary'

interface TechCategory {
  key: 'languages' | 'frameworks' | 'databases' | 'devops' | 'concepts'
  items: string[]
}

const techStack: TechCategory[] = [
  {
    key: 'languages',
    items: ['Python', 'TypeScript', 'SQL', 'Rust'],
  },
  {
    key: 'frameworks',
    items: ['FastAPI', 'React', 'Next.js', 'LangChain'],
  },
  {
    key: 'databases',
    items: ['PostgreSQL', 'MS SQL Server', 'Redis', 'Qdrant'],
  },
  {
    key: 'devops',
    items: ['Docker', 'GitHub Actions', 'Azure DevOps', 'Databricks'],
  },
  {
    key: 'concepts',
    items: ['APIs REST', 'CI/CD', 'RAG', 'Medallion'],
  },
]

export function TechStackSection({ dict: t }: { dict: Dictionary }) {
  return (
    <section className="py-16 lg:py-24 px-6 md:px-12 lg:px-24 border-t border-border">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 lg:mb-12 space-y-4">
          <h2 className="text-3xl lg:text-5xl font-bold tracking-tight">
            {t.techStack.title}
          </h2>
          <p className="text-muted-foreground max-w-xl">
            {t.techStack.graphCaption}
          </p>
        </header>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center">
          <div
            data-scene-stage="stack"
            aria-hidden="true"
            className="relative h-[340px] w-full lg:order-last lg:h-[540px]"
          />

          <div className="space-y-6">
            {techStack.map((category) => (
              <div key={category.key} className="space-y-2">
                <h3 className="text-sm font-semibold">
                  {t.techStack.categories[category.key]}
                </h3>
                <ul className="flex flex-wrap gap-2">
                  {category.items.map((item) => (
                    <li
                      key={item}
                      className="rounded-md border border-border bg-card/60 px-2.5 py-1 text-sm font-medium"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
