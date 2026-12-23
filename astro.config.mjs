import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'
import sitemap from '@astrojs/sitemap'
import { satteri } from '@astrojs/markdown-satteri'

const pages = process.env.PUBLIC_PAGES_URL ? new URL(process.env.PUBLIC_PAGES_URL) : undefined
const base = pages?.pathname.replace(/\/$/, '') || '/'

const prefixMarkdownLinks = {
  name: 'prefix-markdown-links',
  element: {
    filter: ['a'],
    visit(node, context) {
      const href = node.properties?.href
      if (typeof href === 'string' && href.startsWith('/') && !href.startsWith('//')) {
        context.setProperty(node, 'href', base + href)
      }
    },
  },
}

export default defineConfig({
  site: pages?.origin ?? 'https://www.vivesalvajeylibre.es',
  base,
  output: 'static',
  trailingSlash: 'always',
  integrations: pages
    ? []
    : [sitemap({ filter: (url) => !url.includes('/404') && !url.includes('/etiqueta/') })],
  markdown: { processor: satteri({ hastPlugins: base === '/' ? [] : [prefixMarkdownLinks] }) },
  vite: { plugins: [tailwindcss()] },
})
