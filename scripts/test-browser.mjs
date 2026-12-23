import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.woff2': 'font/woff2',
}
const server = createServer((req, res) => {
  let path = resolve(
    'dist',
    '.' + new URL(req.url, 'http://localhost').pathname.replace(/\/$/, '/index.html'),
  )
  if (!path.startsWith(resolve('dist') + sep) || !existsSync(path)) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' })
  res.end(readFileSync(path))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + server.address().port
const audit = process.argv.includes('--lighthouse')
const browser = await chromium.launch({
  channel: process.env.BROWSER || 'msedge',
  args: audit ? ['--remote-debugging-port=9333'] : [],
})
try {
  if (audit) {
    const { default: lighthouse } = await import('lighthouse')
    for (const route of ['/', '/blog/', '/blog/efectos-secundarios/', '/contacto/']) {
      const { lhr } = await lighthouse(url + route, {
        port: 9333,
        hostname: '127.0.0.1',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        logLevel: 'error',
      })
      console.log(
        route,
        Object.values(lhr.categories).map((c) => c.title + ' ' + c.score * 100),
        Object.values(lhr.audits)
          .filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative')
          .map((a) => a.id),
      )
    }
  } else {
    for (const width of [1440, 390, 320]) {
      const page = await browser.newPage({ viewport: { width, height: width > 500 ? 960 : 844 } })
      page.on('pageerror', console.error)
      for (const route of ['/', '/blog/', '/blog/efectos-secundarios/', '/contacto/', '/servicios/']) {
        await page.goto(url + route)
        await page.evaluate(() => document.fonts.ready)
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
          throw Error('Overflow ' + width + route)
        if (route === '/') await page.screenshot({ path: '.cache/home' + width + '.jpg', quality: 85 })
        if (route === '/blog/') {
          await page.locator('.filters summary').click()
          await page.locator('.filters details a').first().click()
          await page.locator('a[rel="next"]').click()
          await page.locator('.card').first().click()
          await page.locator('[data-body]').waitFor()
        }
        if (route === '/contacto/') await page.locator('form').waitFor()
      }
      console.log(width, 'passed')
      await page.close()
    }
  }
} finally {
  await browser.close()
  server.close()
}
