import { cacheLife } from 'next/cache'
import { orderedProjects } from './projects-data'

export type StarCounts = Record<string, number>

const MIN_STARS = 20
const REPOSITORY = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)\/?$/

async function fetchStars(repository: string) {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'User-Agent': 'isllan.dev' }
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  }
  const response = await fetch(`https://api.github.com/repos/${repository}`, { headers, signal: AbortSignal.timeout(5000) })
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} for ${repository}`)
  }
  const body = (await response.json()) as { stargazers_count?: unknown }
  if (typeof body.stargazers_count !== 'number') {
    throw new Error(`GitHub response for ${repository} has no stargazers_count`)
  }
  return body.stargazers_count
}

export async function getProjectStars(): Promise<StarCounts> {
  'use cache'
  cacheLife('hours')

  const requests = orderedProjects.flatMap((project) => {
    const repository = project.github?.match(REPOSITORY)?.[1]
    return repository ? [fetchStars(repository).then((stars) => [project.id, stars] as const)] : []
  })
  const counts: StarCounts = {}
  for (const result of await Promise.allSettled(requests)) {
    if (result.status === 'rejected') {
      console.error('[github-stars]', result.reason)
    } else if (result.value[1] > MIN_STARS) {
      counts[result.value[0]] = result.value[1]
    }
  }
  return counts
}
