import { cached, site } from './source.mjs'
import sharp from 'sharp'
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
export function cover($) {
  const css = $('#o_wblog_post_top .o_record_cover_image').attr('style')
  return css?.match(/url\(["']?(.+?)["']?\)/)?.[1] || $('meta[property="og:image"]').attr('content')
}
export async function media(src, dir, name) {
  const url = new URL(src, site)
  if (
    !['www.vivesalvajeylibre.es', 'vivesalvajeylibre3.odoo.com'].includes(url.hostname) ||
    !url.pathname.startsWith('/web/image/')
  )
    throw Error('Check image ' + url.pathname)
  const key = createHash('sha256').update(url.pathname).digest('hex')
  const bytes = await cached(url.pathname + url.search, '.cache/odoo/' + key + '.img')
  const { format, width, height } = await sharp(bytes).metadata()
  if (!['webp', 'jpeg', 'png', 'gif', 'avif'].includes(format) || width < 2 || height < 2)
    throw Error('Invalid image ' + url.pathname)
  await mkdir(dir, { recursive: true })
  const file = name + '.' + format
  await writeFile(dir + '/' + file, bytes)
  return file
}
