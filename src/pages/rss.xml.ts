import rss from '@astrojs/rss'
import type { APIRoute } from 'astro'
import { published, postPath } from '../lib/blog'
export const GET: APIRoute = async ({ site }) =>
  rss({
    title: 'Vive Salvaje y Libre',
    description: 'Reflexiones de Edurne Ferrero',
    site: site!,
    customData: '<language>es-ES</language>',
    items: (await published()).map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.pubDate,
      categories: [p.data.category, ...p.data.tags],
      link: postPath(p),
    })),
  })
