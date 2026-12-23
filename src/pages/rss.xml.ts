import rss from '@astrojs/rss'
import type { APIRoute } from 'astro'
import { published, postPath } from '../lib/blog'
import { sitePath } from '../lib/site'
export const GET: APIRoute = async ({ site }) =>
  rss({
    title: 'Vive Salvaje y Libre',
    description: 'Reflexiones de Edurne Ferrero',
    site: new URL(sitePath('/'), site),
    customData: '<language>es-ES</language>',
    items: (await published()).map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.pubDate,
      categories: [p.data.category, ...p.data.tags],
      link: sitePath(postPath(p)),
    })),
  })
