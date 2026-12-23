import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
export const site = 'https://www.vivesalvajeylibre.es'
export async function cached(url, file) {
  try {
    return await readFile(file)
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  if (new URL(url, site).origin !== site) throw Error('External source: ' + url)
  for (let n = 0; n < 4; n++) {
    try {
      await delay(350)
      const res = await fetch(new URL(url, site), {
        signal: AbortSignal.timeout(30000),
        headers: { 'user-agent': 'ViveSalvajeYLibre migration/1.0' },
      })
      if (!res.ok) throw Error(res.status + ' ' + url)
      const data = Buffer.from(await res.arrayBuffer())
      await writeFile(file, data)
      return data
    } catch (e) {
      if (n === 3) throw e
      await delay(2000 * 2 ** n)
    }
  }
}
export async function pool(items, fn) {
  let cursor = 0
  const errors = []
  await Promise.all(
    [1, 2, 3].map(async () => {
      while (cursor < items.length) {
        const item = items[cursor++]
        try {
          await fn(item)
        } catch (e) {
          errors.push([item, e.message])
          console.error(item, e)
        }
      }
    }),
  )
  if (errors.length) throw Error(errors.length + ' failures, rerun to resume')
}
export async function inventory() {
  await mkdir('.cache/odoo', { recursive: true })
  const xml = String(await cached('/sitemap.xml', '.cache/odoo/sitemap.xml'))
  const paths = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
  const posts = paths.filter((p) => /^\/blog\/[^/]+-\d+\/[^/]+-\d+$/.test(p))
  if (!posts.length) throw Error('Empty sitemap')
  return { paths, posts }
}
