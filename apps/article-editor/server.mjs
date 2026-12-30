import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import sharp from 'sharp'
import { parse, stringify } from 'yaml'
import { slugify } from '../../src/lib/slug.js'

const run = promisify(execFile)
const editor = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(editor, '../..')
const postsDir = path.join(root, 'src/content/blog')
const assetsDir = path.join(root, 'src/assets/blog')
const storage = path.join(root, '.cache/article-editor')
const draftsDir = path.join(storage, 'drafts')
const port = Number(process.env.VSL_ARTICLE_EDITOR_PORT || 4331)
const host = '127.0.0.1:' + port
const origin = 'http://' + host
const idPattern = /^[a-f0-9-]{36}$/
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const imagePattern = /^[a-z0-9-]+\/[a-z0-9._-]+\.(?:avif|gif|jpe?g|png|webp)$/i
const datePattern = /^\d{4}-\d{2}-\d{2}$/
const madridDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' })
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.avif': 'image/avif',
}
const previewPolicy = "sandbox; default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'"
const previews = new Map()
const mutations = new Set()
let buildingPreview = false

class EditorError extends Error {
  constructor(code, status = 400) {
    super(code)
    this.status = status
  }
}

async function sourcePost(slug) {
  if (!slugPattern.test(slug)) throw new EditorError('notFound', 404)
  const raw = await readFile(path.join(postsDir, slug + '.md'), 'utf8')
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/)
  if (!match) throw new Error('Article frontmatter could not be read: ' + slug)
  return { meta: parse(match[1]), body: match[2].replace(/^(?:\r?\n)/, '') }
}

function coverReference(heroImage) {
  const relative = typeof heroImage === 'string' && heroImage.replace(/^\.\.\/\.\.\/assets\/blog\//, '')
  return relative && imagePattern.test(relative) ? relative : ''
}

async function catalog() {
  const filenames = (await readdir(postsDir)).filter((file) => file.endsWith('.md'))
  const posts = await Promise.all(filenames.map(async (file) => {
    const slug = file.slice(0, -3)
    const { meta } = await sourcePost(slug)
    return { slug, title: meta.title, category: meta.category, cover: coverReference(meta.heroImage) }
  }))
  return {
    posts: posts.sort((a, b) => a.title.localeCompare(b.title, 'es')),
    categories: [...new Set(posts.map((post) => post.category))].sort((a, b) => a.localeCompare(b, 'es')),
  }
}

function articleFields(article) {
  return Object.fromEntries(
    Object.entries({
      title: 180, slug: 120, subtitle: 250, description: 1000, category: 150,
      tags: 4000, date: 10, cover: 500, alt: 350, body: 500_000,
    }).map(([field, max]) => {
      const value = article[field] ?? ''
      if (typeof value !== 'string' || value.length > max) throw new EditorError('invalidDraft')
      return [field, field === 'body' ? value : value.trim()]
    }),
  )
}

async function originalFields(slug) {
  const { meta, body } = await sourcePost(slug)
  return {
    slug, sourceSlug: slug, body, title: meta.title, subtitle: meta.subtitle ?? '',
    description: meta.description, category: meta.category, tags: (meta.tags ?? []).join(', '),
    date: madridDate.format(new Date(meta.pubDate)), cover: coverReference(meta.heroImage),
    alt: meta.heroAlt ?? '',
  }
}

async function findDraft(id) {
  if (!idPattern.test(id)) throw new EditorError('notFound', 404)
  try {
    return JSON.parse(await readFile(path.join(draftsDir, id + '.json'), 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') throw new EditorError('notFound', 404)
    throw error
  }
}

function visibleDraft({ image, ...draft }) {
  return { ...draft, hasUpload: Boolean(image) }
}

async function listDrafts() {
  const files = (await readdir(draftsDir)).filter((file) => idPattern.test(file.slice(0, -5)) && file.endsWith('.json'))
  const drafts = await Promise.all(files.map((file) => findDraft(file.slice(0, -5))))
  return drafts
    .map(({ id, title, sourceSlug, changed }) => ({ id, title, sourceSlug, changed }))
    .sort((a, b) => b.changed.localeCompare(a.changed))
}

async function parseUpload(base64) {
  if (typeof base64 !== 'string' || base64.length > 7_000_000) throw new EditorError('invalidImage')
  try {
    const image = sharp(Buffer.from(base64, 'base64'), { limitInputPixels: 30_000_000 })
    if (!['jpeg', 'png', 'webp'].includes((await image.metadata()).format)) throw new Error('Unsupported image')
    return (await image.rotate().resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 87 }).toBuffer()).toString('base64')
  } catch {
    throw new EditorError('invalidImage')
  }
}

async function saveDraft(id, input) {
  if (!idPattern.test(id)) throw new EditorError('invalidDraft')
  if (mutations.has(id)) throw new EditorError('changedDraft', 409)
  mutations.add(id)
  try {
    const previous = await findDraft(id).catch((error) => {
      if (error.status !== 404) throw error
      return null
    })
    if ((previous?.revision ?? '') !== (input.revision ?? '')) throw new EditorError('changedDraft', 409)
    const sourceSlug = previous?.sourceSlug ?? input.sourceSlug ?? ''
    if (typeof sourceSlug !== 'string') throw new EditorError('invalidDraft')
    if (sourceSlug && !previous) await sourcePost(sourceSlug)
    const fields = articleFields(input)
    if (sourceSlug) {
      fields.slug = sourceSlug
      fields.date = (await originalFields(sourceSlug)).date
    }
    const image = input.upload ? await parseUpload(input.upload) : input.keepUpload ? previous?.image : undefined
    const draft = { ...fields, id, sourceSlug, image, changed: new Date().toISOString(), revision: randomUUID() }
    const file = path.join(draftsDir, id + '.json')
    const temporary = file + '.tmp'
    await writeFile(temporary, JSON.stringify(draft))
    await rename(temporary, file)
    return visibleDraft(draft)
  } finally {
    mutations.delete(id)
  }
}

async function validatePreview(draft) {
  const slug = draft.sourceSlug || draft.slug || slugify(draft.title)
  if (!slugPattern.test(slug) || slug.length > 120 || ['categoria', 'etiqueta', 'pagina'].includes(slug)) {
    throw new EditorError('invalidSlug')
  }
  if (!draft.title || !draft.description || !draft.category || !draft.body.trim()) {
    throw new EditorError('missingFields')
  }
  const original = draft.sourceSlug ? (await sourcePost(draft.sourceSlug)).meta : null
  if (!original) {
    const exists = await stat(path.join(postsDir, slug + '.md')).then(() => true, (error) => {
      if (error.code !== 'ENOENT') throw error
      return false
    })
    if (exists) throw new EditorError('takenSlug')
  }
  const date = draft.date || madridDate.format(new Date())
  const instant = new Date(date + 'T00:00:00Z')
  if (!datePattern.test(date) || !Number.isFinite(+instant) || instant.toISOString().slice(0, 10) !== date) {
    throw new EditorError('invalidDate')
  }
  if (!draft.image) {
    if (!imagePattern.test(draft.cover)) throw new EditorError('missingCover')
    await stat(path.join(assetsDir, draft.cover)).catch(() => { throw new EditorError('missingCover') })
  }
  const cover = draft.image ? slug + '/editor-' + draft.id + '.webp' : draft.cover
  return {
    slug, cover,
    meta: {
      ...original, title: draft.title, subtitle: draft.subtitle, description: draft.description,
      category: draft.category, heroImage: '../../assets/blog/' + cover, heroAlt: draft.alt,
      tags: [...new Set(draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean))],
      pubDate: original?.pubDate ?? instant.toISOString(),
      ...(original ? { updatedDate: new Date().toISOString() } : {}),
      draft: true,
    },
  }
}

async function removePreview(directory) {
  if (path.dirname(directory) !== storage || !path.basename(directory).startsWith('preview-')) {
    throw new Error('Invalid preview cleanup path')
  }
  await rm(directory, { recursive: true, force: true, maxRetries: 3 })
}

async function previewDraft(draft) {
  if (buildingPreview) throw new EditorError('previewBusy', 409)
  buildingPreview = true
  let directory
  try {
    const { slug, cover, meta } = await validatePreview(draft)
    const token = randomUUID()
    directory = await mkdtemp(path.join(storage, 'preview-'))
    const stagedSrc = path.join(directory, 'src')
    await cp(path.join(root, 'src'), stagedSrc, {
      recursive: true,
      filter: (source) => source !== path.join(root, 'src/pages'),
    })
    await cp(path.join(root, 'public'), path.join(directory, 'public'), { recursive: true })
    await cp(path.join(root, 'astro.config.mjs'), path.join(directory, 'astro.config.mjs'))
    await cp(path.join(root, 'package.json'), path.join(directory, 'package.json'))
    const previewRoute = path.join(stagedSrc, 'pages/blog')
    await mkdir(previewRoute, { recursive: true })
    await cp(path.join(editor, 'article-preview.astro.template'), path.join(previewRoute, '[slug].astro'))
    if (draft.image) {
      const stagedImage = path.join(stagedSrc, 'assets/blog', cover)
      await mkdir(path.dirname(stagedImage), { recursive: true })
      await writeFile(stagedImage, Buffer.from(draft.image, 'base64'))
    }
    const markdown = '---\n' + stringify(meta, { lineWidth: 0 }) + '---\n\n' + draft.body.trimEnd() + '\n'
    await writeFile(path.join(stagedSrc, 'content/blog', slug + '.md'), markdown)
    const base = '/preview/' + token
    await run(process.execPath, [path.join(root, 'node_modules/astro/bin/astro.mjs'), 'build', '--base', base], {
      cwd: directory, timeout: 120_000, windowsHide: true,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', VSL_ARTICLE_PREVIEW_SLUG: slug },
    })
    const output = path.join(directory, 'dist')
    const html = await readFile(path.join(output, 'blog', slug, 'index.html'))
    const assetDir = path.join(output, '_astro')
    const names = await readdir(assetDir)
    const assets = new Map(await Promise.all(
      names.filter((name) => types[path.extname(name)]).map(async (name) =>
        [name, await readFile(path.join(assetDir, name))],
      ),
    ))
    previews.set(token, { slug, html, assets })
    if (previews.size > 2) {
      const oldToken = previews.keys().next().value
      previews.delete(oldToken)
    }
    return { url: base + '/blog/' + slug + '/' }
  } catch (error) {
    if (error instanceof EditorError) throw error
    console.error(error.stderr || error.message)
    throw new EditorError('previewFailed', 500)
  } finally {
    buildingPreview = false
    if (directory) await removePreview(directory).catch(console.error)
  }
}

async function jsonBody(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw new EditorError('invalidDraft')
  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length > 8_000_000) throw new EditorError('invalidImage', 413)
    chunks.push(chunk)
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error()
    return data
  } catch {
    throw new EditorError('invalidDraft')
  }
}

function send(response, data, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(data))
}

async function sendFile(response, file) {
  const content = await readFile(file)
  const headers = { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' }
  response.writeHead(200, headers)
  response.end(content)
}

async function route(request, response) {
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  if (request.headers.host !== host) throw new EditorError('notAllowed', 403)
  const pathname = new URL(request.url, origin).pathname
  if (request.method === 'POST') {
    if (request.headers.origin !== origin) throw new EditorError('notAllowed', 403)
    const save = pathname.match(/^\/api\/drafts\/([a-f0-9-]+)$/)
    if (save) return send(response, await saveDraft(save[1], await jsonBody(request)))
    const preview = pathname.match(/^\/api\/drafts\/([a-f0-9-]+)\/preview$/)
    if (preview) return send(response, await previewDraft(await findDraft(preview[1])))
  }
  if (request.method !== 'GET') throw new EditorError('notFound', 404)
  if (pathname === '/api/catalog') return send(response, await catalog())
  if (pathname === '/api/drafts') return send(response, await listDrafts())
  const draft = pathname.match(/^\/api\/drafts\/([a-f0-9-]+)(\/cover)?$/)
  if (draft) {
    const saved = await findDraft(draft[1])
    if (!draft[2]) return send(response, visibleDraft(saved))
    if (!saved.image) throw new EditorError('notFound', 404)
    response.writeHead(200, { 'Content-Type': 'image/webp' })
    return response.end(Buffer.from(saved.image, 'base64'))
  }
  const original = pathname.match(/^\/api\/posts\/([a-z0-9-]+)$/)
  if (original) return send(response, await originalFields(original[1]))
  const cover = pathname.slice('/cover/'.length)
  if (pathname.startsWith('/cover/') && imagePattern.test(cover)) {
    return sendFile(response, path.join(assetsDir, cover))
  }
  const generated = pathname.match(/^\/preview\/([a-f0-9-]+)\/(.*)$/)
  if (generated && previews.has(generated[1])) {
    const { slug, html, assets } = previews.get(generated[1])
    const file = generated[2]
    if (file === 'blog/' + slug + '/') {
      response.writeHead(200, {
        'Content-Type': types['.html'],
        'Content-Security-Policy': previewPolicy,
      })
      return response.end(html)
    }
    if (file.startsWith('_astro/')) {
      const asset = assets.get(file.slice('_astro/'.length))
      if (asset) {
        const headers = { 'Content-Type': types[path.extname(file)] }
        if (file.endsWith('.woff2')) headers['Access-Control-Allow-Origin'] = '*'
        response.writeHead(200, headers)
        return response.end(asset)
      }
    }
  }
  if (pathname === '/ramita.svg') return sendFile(response, path.join(root, 'public/ramita.svg'))
  const files = {
    '/': 'index.html', '/style.css': 'style.css', '/editor.js': 'editor.js',
    '/strings.js': 'strings.js', '/responses.js': 'responses.js',
  }
  if (Object.hasOwn(files, pathname)) {
    response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
    return sendFile(response, path.join(editor, files[pathname]))
  }
  throw new EditorError('notFound', 404)
}

await mkdir(draftsDir, { recursive: true })
createServer((request, response) => {
  route(request, response).catch((error) => {
    if (error instanceof EditorError) return send(response, { error: error.message }, error.status)
    if (error.code === 'ENOENT') return send(response, { error: 'notFound' }, 404)
    console.error(error.message)
    send(response, { error: 'serverError' }, 500)
  })
}).listen(port, '127.0.0.1', () => console.log('Vive Salvaje y Libre article editor · ' + origin))
