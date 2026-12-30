import { strings } from './strings.js'
import { createResponses } from './responses.js'

const byId = (id) => document.getElementById(id)
const form = byId('article-form')
const fields = byId('fields')
const input = (name) => form.elements.namedItem(name)
const status = byId('status')
const cover = byId('cover-thumb')
const previewPane = byId('preview-pane')
const frame = byId('preview-frame')
const editable = ['title', 'slug', 'subtitle', 'description', 'date', 'category', 'tags', 'cover', 'alt', 'body']
let language = 'es'
try {
  if (localStorage.getItem('vsl-editor-language') === 'en') language = 'en'
} catch {}
let library = { posts: [], categories: [] }
let drafts = []
let active
let dirty = false
let busy = false
let statusKey = 'loading'
let displayError = false
let uploadFile
let uploadUrl
let keepUpload = false
let manualSlug = false

const translate = (key) => strings[language][key] || strings[language].serverError
const responses = createResponses(translate, (slug, section) => {
  if (busy) return
  if (active?.sourceSlug === slug) responses.show(section)
  else changeArticle(() => request('/api/posts/' + slug), section)
}, (section) => {
  form.hidden = section !== 'edit'
  previewPane.hidden = form.hidden || !frame.hasAttribute('src')
})
const slugify = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const searchKey = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

function setStatus(key, error = false) {
  statusKey = key
  displayError = error
  status.textContent = key ? translate(key) : ''
  status.dataset.error = String(error)
}

function applyLanguage() {
  document.documentElement.lang = language === 'es' ? 'es-ES' : 'en'
  document.title = translate('heading') + ' · Vive Salvaje y Libre'
  for (const element of document.querySelectorAll('[data-text]')) {
    element.textContent = translate(element.dataset.text)
  }
  for (const element of document.querySelectorAll('[data-label]')) {
    element.setAttribute('aria-label', translate(element.dataset.label))
  }
  frame.title = translate('previewTitle')
  byId('search').placeholder = translate('search')
  byId('covers').options[0].text = translate('emptyCover')
  for (const button of document.querySelectorAll('[data-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language))
  }
  setStatus(statusKey, displayError)
  responses.render()
  renderLists()
}

async function request(url, data) {
  const options = data === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  }
  let response
  try {
    response = await fetch(url, options)
  } catch {
    throw new Error('serverError')
  }
  const value = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(value.error || 'serverError')
  return value
}

function renderEntries(parent, records, current, empty) {
  const fragment = document.createDocumentFragment()
  for (const { id, title, action } of records) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = title || translate('untitled')
    if (current === id) button.setAttribute('aria-current', 'true')
    button.addEventListener('click', () => changeArticle(action))
    fragment.append(button)
  }
  if (!records.length) {
    const message = document.createElement('small')
    message.textContent = translate(empty)
    fragment.append(message)
  }
  parent.replaceChildren(fragment)
}

function renderLists() {
  renderEntries(byId('drafts'), drafts.map((draft) => ({
    ...draft, action: () => request('/api/drafts/' + draft.id),
  })), active?.id, 'noDrafts')
  const query = searchKey(byId('search').value.trim())
  renderEntries(byId('articles'), library.posts.filter((post) => searchKey(post.title).includes(query)).map((post) => ({
    id: post.slug, title: post.title,
    action: () => request('/api/posts/' + post.slug),
  })), active?.sourceSlug, 'noArticles')
}

function populateLibrary() {
  responses.setPosts(library.posts)
  byId('categories').replaceChildren(...library.categories.map((category) => new Option(category)))
  const covers = new Map()
  for (const post of library.posts) {
    if (post.cover) covers.set(post.cover, post.title)
  }
  byId('covers').replaceChildren(
    new Option(translate('emptyCover'), ''),
    ...Array.from(covers, ([filename, title]) => new Option(title, filename)),
  )
}

function showCover() {
  const url = uploadUrl
    || (keepUpload && active.id ? '/api/drafts/' + active.id + '/cover' : '')
    || (input('cover').value ? '/cover/' + input('cover').value : '')
  cover.hidden = !url
  if (url) cover.src = url
  else cover.removeAttribute('src')
  byId('remove-cover').hidden = !uploadFile && !keepUpload
}

function clearUpload() {
  if (uploadUrl) URL.revokeObjectURL(uploadUrl)
  uploadUrl = undefined
  uploadFile = undefined
  keepUpload = false
  byId('upload').value = ''
}

function openArticle(article = {}) {
  clearUpload()
  form.reset()
  active = { ...article, id: article.id || crypto.randomUUID(), revision: article.revision || '' }
  for (const name of editable) input(name).value = active[name] ?? ''
  input('slug').readOnly = Boolean(active.sourceSlug)
  input('date').readOnly = Boolean(active.sourceSlug)
  manualSlug = Boolean(active.slug)
  keepUpload = Boolean(active.hasUpload)
  dirty = false
  closePreview()
  responses.open(active.sourceSlug)
  showCover()
  renderLists()
  setStatus(active.revision ? 'saved' : active.sourceSlug ? 'editing' : '')
}

function updateControls() {
  fields.disabled = busy || !active
  byId('save').disabled = busy || !active
  byId('preview').disabled = busy || !active
  byId('new').disabled = busy
}

async function run(action) {
  if (busy) return
  busy = true
  updateControls()
  try {
    await action()
  } catch (error) {
    setStatus(error.message, true)
  } finally {
    busy = false
    updateControls()
  }
}

function changeArticle(load, section = 'edit') {
  return run(async () => {
    if (dirty) await saveDraft()
    openArticle(await load())
    if (section === 'edit') input('title').focus()
    else responses.show(section)
  })
}

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.addEventListener('load', () => resolve(reader.result.split(',')[1]))
  reader.addEventListener('error', () => reject(new Error('invalidImage')))
  reader.readAsDataURL(file)
})

async function saveDraft() {
  if (active.revision && !dirty) {
    setStatus('saved')
    return
  }
  setStatus('saving')
  const values = Object.fromEntries(editable.map((name) => [name, input(name).value]))
  const saved = await request('/api/drafts/' + active.id, {
    ...values, sourceSlug: active.sourceSlug, revision: active.revision, keepUpload,
    upload: uploadFile ? await readFile(uploadFile) : undefined,
  })
  active = saved
  dirty = false
  clearUpload()
  keepUpload = saved.hasUpload
  showCover()
  drafts = await request('/api/drafts')
  renderLists()
  setStatus('saved')
}

function closePreview() {
  previewPane.hidden = true
  frame.removeAttribute('src')
}

function markDirty() {
  dirty = true
  closePreview()
  setStatus('unsaved')
}

for (const button of document.querySelectorAll('[data-language]')) {
  button.addEventListener('click', () => {
    language = button.dataset.language
    try { localStorage.setItem('vsl-editor-language', language) } catch {}
    applyLanguage()
  })
}
for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    frame.classList.toggle('mobile', button.dataset.view === 'mobile')
    for (const other of document.querySelectorAll('[data-view]')) {
      other.setAttribute('aria-pressed', String(other === button))
    }
  })
}
byId('new').addEventListener('click', () => changeArticle(async () => ({})))
byId('search').addEventListener('input', renderLists)
form.addEventListener('input', (event) => {
  if (event.target.id === 'upload') return
  if (event.target.name === 'slug') manualSlug = Boolean(input('slug').value)
  if (event.target.name === 'title' && !manualSlug && !active.sourceSlug) {
    input('slug').value = slugify(input('title').value).slice(0, 120).replace(/-$/, '')
  }
  if (event.target.name === 'cover') {
    clearUpload()
    showCover()
  }
  markDirty()
})
byId('upload').addEventListener('change', (event) => {
  const file = event.target.files[0]
  if (!file) return
  if (file.size > 5_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    event.target.value = ''
    setStatus('invalidImage', true)
    return
  }
  clearUpload()
  uploadFile = file
  uploadUrl = URL.createObjectURL(file)
  showCover()
  markDirty()
})
byId('remove-cover').addEventListener('click', () => {
  clearUpload()
  showCover()
  markDirty()
})
form.addEventListener('submit', (event) => {
  event.preventDefault()
  run(saveDraft)
})
byId('preview').addEventListener('click', () => run(async () => {
  await saveDraft()
  setStatus('building')
  const { url } = await request('/api/drafts/' + active.id + '/preview', {})
  frame.src = url
  previewPane.hidden = false
  setStatus('ready')
  previewPane.scrollIntoView({ block: 'start' })
}))
window.addEventListener('beforeunload', (event) => {
  if (dirty) {
    event.preventDefault()
  }
})

populateLibrary()
applyLanguage()
await run(async () => {
  const [articleLibrary, savedDrafts] = await Promise.all([request('/api/catalog'), request('/api/drafts')])
  library = articleLibrary
  drafts = savedDrafts
  populateLibrary()
  openArticle(drafts.length ? await request('/api/drafts/' + drafts[0].id) : {})
})
