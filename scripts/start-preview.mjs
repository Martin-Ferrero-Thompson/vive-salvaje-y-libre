import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const previews = {
  website: {
    port: 4321,
    title: 'Coaching estratégico y terapia de pareja con Edurne Ferrero · Vive Salvaje y Libre',
    command: ['node_modules/astro/bin/astro.mjs', 'dev', '--host', '127.0.0.1', '--port', '4321'],
  },
  editor: {
    port: 4331,
    title: 'Editor de artículos · Vive Salvaje y Libre',
    command: ['apps/article-editor/server.mjs'],
    env: { VSL_ARTICLE_EDITOR_PORT: '4331' },
  },
}

const name = process.argv[2]
if (!Object.hasOwn(previews, name)) {
  console.error('Choose the website or editor preview.')
  process.exit(1)
}

const { port, title, command, env } = previews[name]
const url = 'http://127.0.0.1:' + port + '/'
let response
try {
  response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'manual' })
} catch (error) {
  if (error.cause?.code !== 'ECONNREFUSED') {
    console.error('Could not check the preview at ' + url + ' ' + error.message)
    process.exit(1)
  }
}

if (response) {
  const homepage = await response.text()
  if (!response.ok || !homepage.includes('<title>' + title + '</title>')) {
    console.error('Port ' + port + ' is responding, but it does not serve the expected ' + name + '.')
    process.exit(1)
  }
  console.log('The ' + name + ' is already running at ' + url)
} else {
  const child = spawn(process.execPath, command, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  })
  child.on('error', (error) => {
    console.error(error.message)
    process.exitCode = 1
  })
  child.on('exit', (code, signal) => {
    process.exitCode = code ?? (signal === 'SIGINT' ? 0 : 1)
  })
}
