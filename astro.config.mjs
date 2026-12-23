import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'
import sitemap from '@astrojs/sitemap'
export default defineConfig({
  site: 'https://www.vivesalvajeylibre.es',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (url) => !url.includes('/404') && !url.includes('/etiqueta/') })],
  vite: { plugins: [tailwindcss()] },
})
