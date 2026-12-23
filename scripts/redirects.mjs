import { readFileSync as read, writeFileSync as write } from 'node:fs'
import { load } from 'cheerio'
const { posts } = JSON.parse(read('migration/inventory.json'))
const rules = read('public/_redirects', 'utf8').trim().split(/\r?\n/)
const images = new Map()
for (const { url, legacyCover } of posts) {
  const $ = load(read('dist' + url + 'index.html'))
  const path = $('.cover').attr('src')
  if (!path?.startsWith('/_astro/')) throw Error('Missing cover: ' + url)
  images.set(legacyCover, path)
}
for (const [from, to] of images) rules.push(from + ' ' + to + ' 301')
if (rules.length > 2000) throw Error('Cloudflare static redirects limit')
write('dist/_redirects', rules.join('\n') + '\n')
