import type { MetadataRoute } from 'next'
import { PAGES, pageUrl } from '@/shared/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return PAGES.map((page) => ({
    url: pageUrl(page.path),
    lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }))
}
