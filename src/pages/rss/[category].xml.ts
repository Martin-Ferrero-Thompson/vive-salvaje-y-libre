import rss from '@astrojs/rss'
import type { APIRoute } from 'astro'
import { published, postPath } from '../../lib/blog'
import { slugify } from '../../lib/slug'
import { sitePath } from '../../lib/site'
export async function getStaticPaths() {
  const posts = await published()
  return [...new Set(posts.map((p) => p.data.category))].map((name) => ({
    params: { category: slugify(name) },
    props: {
      name,
      items: posts
        .filter((p) => p.data.category === name)
        .map((p) => ({
          title: p.data.title,
          description: p.data.description,
          pubDate: p.data.pubDate,
          link: sitePath(postPath(p)),
        })),
    },
  }))
}
export const GET: APIRoute = ({ site, props }) =>
  rss({
    title: props.name + ' · Vive Salvaje y Libre',
    description: 'Reflexiones de Edurne Ferrero',
    site: new URL(sitePath('/'), site),
    items: props.items,
    customData: '<language>es-ES</language>',
  })
