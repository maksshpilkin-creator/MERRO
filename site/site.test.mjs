import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { createSite } from './server.mjs'

async function localSite(t, send) {
  const server = createSite(send).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}`
}

test('public routes, local assets, direct CMS links and video byte ranges', async t => {
  const url = await localSite(t, null)
  const pages = new Map([
    ['/', 'Безупречный блеск'],
    ['/treatments/refine', 'Полировка кузова'],
    ['/treatments/protect', 'Керамика и защитная плёнка'],
    ['/treatments/maintain', 'Химчистка и оклейка'],
  ])
  for (const [route, heading] of pages) {
    const response = await fetch(url + route, { redirect: 'manual' })
    assert.equal(response.status, 200, route)
    const html = await response.text()
    const h1 = html.match(/<h1(?:\s[^>]*)?>(.*?)<\/h1>/s)?.[1]
    assert.ok(h1?.includes(heading), route)
    assert.match(html, /href="\/#enquire"/)
    if (route === '/') {
      for (const destination of [...pages.keys()].slice(1)) assert.ok(html.includes(`href="${destination}"`))
      assert.equal([...html.matchAll(/<details><summary>/g)].length, 6)
      assert.equal([...html.matchAll(/class="scene"/g)].length, 3)
      assert.match(html, /<form[^>]+action="\/api\/enquiry"/)
    }
    const assets = [...new Set([...html.matchAll(/(?:src|poster)="(\/[^"]+)"/g)].map(match => match[1]))]
    for (const asset of assets) assert.equal((await fetch(url + asset, { method: 'HEAD' })).status, 200, asset)
  }
  const missing = await fetch(url + '/treatments/missing')
  assert.equal(missing.status, 404)
  assert.match(await missing.text(), /Страница не найдена/)
  const range = await fetch(url + '/media/hero.mp4', { headers: { Range: 'bytes=0-31' } })
  assert.equal(range.status, 206)
  assert.match(range.headers.get('content-range'), /^bytes 0-31\//)
  assert.equal((await range.arrayBuffer()).byteLength, 32)
})

test('enquiry rejects invalid requests and sends valid data to the configured transport', async t => {
  const received = []
  const url = await localSite(t, async data => { received.push(data) })
  const enquiry = { name: 'Проверка', email: 'visitor@example.net', message: 'MERRO: тест формы' }
  const post = (values, headers = {}) => fetch(url + '/api/enquiry', {
    method: 'POST',
    headers: { Accept: 'application/json', ...headers },
    body: new URLSearchParams(values),
  })

  assert.equal((await post(enquiry, { Origin: 'https://other.example.net' })).status, 403)
  assert.equal((await post({ ...enquiry, email: 'broken' })).status, 422)
  assert.equal((await post({ ...enquiry, website: 'bot.example.net' })).status, 400)
  assert.equal((await post({ ...enquiry, message: 'a'.repeat(19000) })).status, 413)
  assert.deepEqual(received, [])
  assert.equal((await post(enquiry)).status, 202)
  assert.deepEqual(received, [enquiry])
  for (let attempt = 0; attempt < 4; attempt++) assert.equal((await post(enquiry)).status, 202)
  assert.equal((await post(enquiry)).status, 429)
})

test('enquiry shows an honest response when transport is missing or fails', async t => {
  for (const [sender, expected] of [[null, 503], [async () => { throw new Error('Rejected') }, 502]]) {
    const url = await localSite(t, sender)
    const response = await fetch(url + '/api/enquiry', {
      method: 'POST',
      body: new URLSearchParams({ name: 'Проверка', email: 'visitor@example.net', message: 'MERRO: тест формы' }),
    })
    assert.equal(response.status, expected)
    assert.match(await response.text(), /позвоните|по телефону/i)
  }
})

test('scrolling updates the comparison and scene at mobile and desktop heights and respects reduced motion', async () => {
  const script = await readFile(new URL('./public/site.js', import.meta.url), 'utf8')
  for (const viewport of [680, 900]) {
    const events = new Map()
    const changes = []
    const variables = new Map()
    const frames = []
    const preference = { matches: false, addEventListener: (_, callback) => events.set('preference', callback) }
    const style = { setProperty: (key, value) => variables.set(key, value) }
    const board = { offsetHeight: 420, style }
    const distance = viewport * .6
    let position = 50
    const track = {
      firstElementChild: board,
      getBoundingClientRect: () => ({ top: position, bottom: position + 420 + distance, height: 420 + distance }),
    }
    const scene = { style, getBoundingClientRect: () => ({ top: viewport / 2, bottom: viewport }) }
    runInNewContext(script, {
      innerHeight: viewport,
      matchMedia: () => preference,
      getComputedStyle: () => ({ top: '50px' }),
      addEventListener: (event, callback) => events.set(event, callback),
      requestAnimationFrame: callback => frames.push(callback),
      document: {
        addEventListener() {},
        querySelector: selector => selector === '.compare-track' ? track : null,
        querySelectorAll: () => [scene],
        documentElement: { classList: { toggle: (_, value) => changes.push(value) } },
      },
    })
    frames.shift()()
    assert.equal(variables.get('--compare-mask'), '100%')
    assert.ok(Number(variables.get('--scene-scale')) > 1)
    position -= distance
    events.get('scroll')()
    frames.shift()()
    assert.equal(variables.get('--compare-mask'), '0%')
    preference.matches = true
    events.get('preference')()
    variables.clear()
    frames.shift()()
    assert.deepEqual(changes, [true, false])
    assert.equal(variables.size, 0)
  }
})
