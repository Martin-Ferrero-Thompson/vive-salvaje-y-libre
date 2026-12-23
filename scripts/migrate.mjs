import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { load } from 'cheerio'
import Turndown from 'turndown'
import { stringify } from 'yaml'
import { inventory, site } from './source.mjs'
import { media, cover } from './media.mjs'
import { slugify } from '../src/lib/slug.js'

const { paths, posts } = await inventory()
const clean = (p) => p.split('/').pop().replace(/-\d+$/, '')
const rules = new Map([
  ['/contactus', '/contacto/'],
  ['/cookie-policy', '/cookies/'],
  ['/blog', '/blog/'],
])
const targets = new Set(),
  report = []
function redirect(from, to) {
  if (rules.has(from) && rules.get(from) !== to) throw Error('Conflict ' + from)
  rules.set(from, to)
}
const previousPosts = JSON.parse(
  await readFile('migration/inventory.json', 'utf8').catch(() => '{ "posts":[] }'),
).posts
const assigned = new Map(previousPosts.map((post) => [post.legacyUrl, post.url.split('/')[2]]))
for (const p of posts.toSorted((a, b) => Number(assigned.has(b)) - Number(assigned.has(a)))) {
  const base = clean(p)
  const slug = assigned.get(p) ?? (targets.has(base) ? p.split('/').pop() : base)
  if (!/^[a-z0-9-]+$/.test(slug) || targets.has(slug)) throw Error('Check slug ' + slug)
  targets.add(slug)
  redirect(p, '/blog/' + slug + '/')
  redirect(p + '/', '/blog/' + slug + '/')
}
const date = (s) => new Date(s.replace(' ', 'T') + 'Z').toISOString()
const text = (s) => s.replace(/\s+/g, ' ').trim()
const md = new Turndown({ headingStyle: 'atx', bulletListMarker: '-', hr: '---' })
md.addRule('headings', {
  filter: ['h1', 'h4', 'h5', 'h6'],
  replacement: (s) => '\n\n## ' + text(s) + '\n\n',
})
md.addRule('table', {
  filter: 'table',
  replacement: (_, el) => {
    const rows = [...Array.from(el.getElementsByTagName('tr'))].map(
      (tr) =>
        '| ' +
        [...Array.from(tr.getElementsByTagName('td'))]
          .map((td) => text(td.textContent).replaceAll('|', '\\|'))
          .join(' | ') +
        ' |',
    )
    rows.splice(1, 0, '| --- | --- |')
    return '\n\n' + rows.join('\n') + '\n\n'
  },
})
await mkdir('src/content/blog', { recursive: true })
await mkdir('public', { recursive: true })
await mkdir('migration', { recursive: true })
for (const p of posts) {
  const slug = rules.get(p).split('/')[2],
    cat = p.slice(0, p.lastIndexOf('/'))
  const $ = load(await readFile('.cache/odoo/' + p.split('/').pop() + '.html'))
  const meta = (k) =>
    $('meta[name="' + k + '"],meta[property="' + k + '"]')
      .first()
      .attr('content')
  const body = $('.o_wblog_post_content_field')
  const title = text($('#o_wblog_post_top h1').text())
  const category = text($('#o_wblog_post_top .breadcrumb-item a').last().text())
  const author = text($('#o_wblog_post_top .o_not_editable span').first().text())
  if (body.length !== 1 || !title || !author || !category || !body.text().trim())
    throw Error('Missing data ' + p)
  redirect(cat, '/blog/categoria/' + slugify(category) + '/')
  redirect(cat + '/feed', '/rss/' + slugify(category) + '.xml')
  const tags = $('meta[property="article:tag"]')
    .map((_, e) => e.attribs.content)
    .get()
  $('a[href*="/tag/"]').each((_, e) => {
    const tag = $(e).text().trim()
    if (tags.includes(tag)) redirect(e.attribs.href, '/blog/etiqueta/' + slugify(tag) + '/')
  })
  const folder = 'src/assets/blog/' + slug,
    rel = '../../assets/blog/' + slug + '/'
  const heroImage = rel + (await media(cover($), folder, 'cover'))
  const data = {
    title,
    subtitle: text($('#o_wblog_post_top #o_wblog_post_subtitle').text()),
    author,
    seoTitle: text($('title').text()),
    keywords: meta('keywords'),
    ogTitle: meta('og:title'),
    ogDescription: meta('og:description'),
    description: meta('description') || meta('og:description') || text(body.text()).slice(0, 155),
    pubDate: date(meta('article:published_time')),
    updatedDate: date(meta('article:modified_time')),
    heroImage,
    category,
    tags,
    draft: false,
    legacyUrl: p,
  }
  body.find('script,style,noscript').remove()
  let images = 0
  for (const el of body.find('img')) {
    const src = el.attribs.src
    const emoji = src.match(/^https:\/\/fonts.gstatic.com\/s\/e\/notoemoji\/[\d.]+\/([a-f0-9]+)\//)
    if (emoji) {
      $(el).replaceWith(String.fromCodePoint(parseInt(emoji[1], 16)))
      continue
    }
    $(el).attr('src', rel + (await media(src, folder, 'image-' + ++images)))
  }
  for (const el of body.find('a')) {
    const url = new URL(el.attribs.href, site)
    if (url.hostname === 'instante.no') $(el).replaceWith($(el).contents())
    else if (['vivesalvajey.libre.es', '~vivesalvajeylibre.es'].includes(url.hostname))
      $(el).attr('href', '/')
    else if (url.origin === site)
      $(el).attr('href', rules.get(url.pathname) || (url.pathname === '/blog' ? '/blog/' : url.pathname))
  }
  const markdown = md.turndown(body.html().replaceAll('\u200b', '')).trim()
    .replace(/(?<!\[)https:\/\/www\.vivesalvajeylibre\.es\/blog(?=\s|$)/g, '[$&](/blog/)')
  if (!markdown || markdown.includes('/web/image/')) throw Error('Check conversion ' + p)
  const output = '---\n' + stringify(data, { lineWidth: 0 }) + '---\n\n' + markdown + '\n'
  const file = 'src/content/blog/' + slug + '.md'
  const previous = await readFile(file, 'utf8').catch(() => undefined)
  if (previous && previous !== output && !process.argv.includes('--replace'))
    throw Error('Review local edits before using --replace: ' + file)
  if (previous !== output) await writeFile(file, output)
  report.push({
    legacyUrl: p,
    url: rules.get(p),
    legacyCover: new URL(cover($), site).pathname,
    pubDate: data.pubDate,
    category,
    tags,
    images: 1 + images,
  })
}
if (rules.size > 2000) throw Error('Pages redirect limit exceeded')
await writeFile('public/_redirects', [...rules].map(([from, to]) => from + ' ' + to + ' 301\n').join(''))
await writeFile(
  'migration/inventory.json',
  JSON.stringify({ unmapped: paths.filter((p) => !rules.has(p)), posts: report }, null, 2),
)
console.log(report.length, 'posts', rules.size, 'redirects')
