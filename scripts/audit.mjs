import { readFileSync as read, existsSync as exists, readdirSync as list } from 'node:fs'
import { load } from 'cheerio'
import { site } from './source.mjs'

const errors = []
const { posts } = JSON.parse(read('migration/inventory.json'))
const sitemap = read('dist/sitemap-0.xml', 'utf8')
const rules = new Map()
const files = list('dist', { recursive: true }).filter((x) => x.endsWith('.html'))
const check = (condition, msg) => {
  if (!condition) errors.push(msg)
}
const file = (path) => 'dist' + decodeURI(path) + (path.endsWith('/') ? 'index.html' : '')
for (const line of read('dist/_redirects', 'utf8').trim().split(/\r?\n/)) {
  const [from, to, status] = line.split(/\s+/)
  check(status === '301' && !rules.has(from) && exists(file(to)) && line.length <= 1000, line)
  rules.set(from, to)
}
check(rules.size <= 2000, 'Pages redirect limit')
for (const [from, to] of rules) check(!rules.has(to), 'chain ' + from)
const links = new Set()
for (const path of files) {
  const $ = load(read('dist/' + path))
  const actual = '/' + path.replaceAll('\\', '/').replace(/index.html$/, '')
  if (!$('meta[name=robots]').attr('content')?.includes('noindex'))
    check($('link[rel=canonical]').attr('href') === site + actual, 'canonical ' + path)
  check($('h1').length === 1, 'heading ' + path)
  for (const el of $('a[href],img[src],link[href],script[src],meta[property="og:image"]')) {
    const a = el.attribs
    const url = new URL(a.href || a.src || a.content, site + actual)
    if (url.origin === site) links.add(url.pathname)
    if (el.tagName === 'img') check(url.origin === site && a.alt !== undefined, 'image ' + path)
  }
}
for (const path of links) check(exists(file(path)) && !rules.has(path), 'link ' + path)
const normalized = (s) =>
  s
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase()
let compared = 0
for (const post of posts) {
  const { url, legacyUrl, pubDate, images } = post
  check(rules.get(legacyUrl) === url && sitemap.includes('<loc>' + site + url + '</loc>'), 'map ' + url)
  const $ = load(read(file(url)))
  check(
    $('time').attr('datetime') === pubDate && $('article img').length === images,
    'metadata/media ' + url,
  )
  const source = '.cache/odoo/' + legacyUrl.split('/').pop() + '.html'
  if (exists(source)) {
    const old = load(read(source))
    const before = normalized(old('.o_wblog_post_content_field').text())
    const after = normalized($('[data-body]').text())
    compared++
    if (before !== after) {
      let i = 0
      while (before[i] === after[i]) i++
      errors.push([url, i, before.slice(i, i + 30), after.slice(i, i + 30)])
    }
  }
}
console.log({
  pages: files.length,
  links: links.size,
  redirects: rules.size,
  posts: posts.length,
  compared,
  errors: errors.length,
})
if (errors.length) {
  console.error(errors.slice(0, 30))
  process.exitCode = 1
}
