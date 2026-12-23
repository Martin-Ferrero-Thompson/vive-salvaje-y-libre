import { readFile } from 'node:fs/promises'
import { inventory, pool } from './source.mjs'
import { media, cover } from './media.mjs'
import { load } from 'cheerio'
const { posts } = await inventory()
await media('/web/image/14326-6bd6a6ab/IMG-20251111-WA0026.webp', 'src/assets', 'edurne')
await pool(posts, async (p) => {
  const $ = load(await readFile('.cache/odoo/' + p.split('/').pop() + '.html'))
  await media(cover($), '.cache/odoo', p.split('/').pop())
  for (const e of $('.o_wblog_post_content_field img'))
    if (!e.attribs.src.includes('fonts.gstatic.com')) await media(e.attribs.src, '.cache/odoo', 'inline')
})
