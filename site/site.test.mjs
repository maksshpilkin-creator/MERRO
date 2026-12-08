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
    const h1 = html.match(/<h1(?:\s[^>]*)?>(.*?)<\/h1>/s)?.[1]?.replace(/<[^>]*>/g, '')
    assert.ok(h1?.includes(heading), route)
    assert.match(html, /href="\/#enquire"/)
    if (route === '/') {
      for (const destination of [...pages.keys()].slice(1)) assert.ok(html.includes(`href="${destination}"`))
      const cards = [...html.matchAll(/<a class="service-card" href="\/treatments\/([^"]+)">(.*?)<\/a>/gs)]
      const cardImages = Object.fromEntries(cards.map(([, slug, body]) => [
        slug, [...body.matchAll(/src="\/media\/([^"]+)"/g)].map(([, image]) => image),
      ]))
      assert.deepEqual(cardImages, {
        refine: ['audi-r8-polish.webp'],
        protect: ['audi-r8-film.webp', 'audi-r8-ceramic.webp'],
        maintain: ['interior.webp'],
      })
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
  const range = await fetch(url + '/media/hero-merro.mp4', { headers: { Range: 'bytes=0-31' } })
  assert.equal(range.status, 206)
  assert.match(range.headers.get('content-range'), /^bytes 0-31\//)
  assert.equal((await range.arrayBuffer()).byteLength, 32)
  assert.equal((await fetch(url + '/fonts/manrope-600.woff2', { method: 'HEAD' })).headers.get('content-type'), 'font/woff2')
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

test('scrolling updates photos and protection stages and respects reduced motion', async () => {
  const script = await readFile(new URL('./public/site.js', import.meta.url), 'utf8')
  for (const viewport of [680, 900]) {
    const events = new Map()
    const changes = []
    const variables = new Map()
    const frames = []
    const preference = { matches: false, addEventListener: (_, callback) => events.set('preference', callback) }
    const style = { setProperty: (key, value) => variables.set(key, String(value)) }
    const board = { offsetHeight: 420, style }
    const distance = viewport * 1.3
    let position = 50
    const track = {
      firstElementChild: board,
      getBoundingClientRect: () => ({ top: position, bottom: position + 420 + distance, height: 420 + distance }),
    }
    const mockNode = (rect, props = style) => {
      const attributes = new Set()
      return {
        dataset: {},
        style: props,
        getBoundingClientRect: rect,
        hasAttribute: key => attributes.has(key),
        toggleAttribute: (key, enabled) => enabled ? attributes.add(key) : attributes.delete(key),
        setAttribute: key => attributes.add(key),
        removeAttribute: key => attributes.delete(key),
      }
    }
    const caption = { ...mockNode(), scrollHeight: 160 }
    const scenes = Array.from({ length: 3 }, (_, index) => {
      const props = new Map()
      return { ...mockNode(null, { setProperty: (key, value) => props.set(key, String(value)) }), props, index, querySelector: () => caption }
    })
    let sceneTop = 112
    const studio = { ...mockNode(() => ({ top: sceneTop, height: 1000 })), firstElementChild: { offsetHeight: 600 } }
    const cardProps = new Map()
    let cardTop = viewport
    const card = { ...mockNode(null, { setProperty: (key, value) => cardProps.set(key, String(value)) }),
      querySelector: selector => selector === '.service-copy' ? caption : { getBoundingClientRect: () => ({ top: cardTop, height: 300 }) } }
    let protectionTop = 100
    const layers = [0, 1, 2].map(() => mockNode(() => ({ top: 100, height: 300 })))
    const protection = { ...mockNode(() => ({ top: protectionTop })), clientWidth: 1000, querySelectorAll: () => layers }
    runInNewContext(script, {
      innerHeight: viewport,
      innerWidth: 1200,
      matchMedia: () => preference,
      getComputedStyle: () => ({ top: '50px' }),
      addEventListener: (event, callback) => events.set(event, callback),
      requestAnimationFrame: callback => frames.push(callback),
      document: {
        addEventListener() {},
        querySelector: selector => ({ '.compare-track': track, '.scenes--studio': studio, '.protection-story': protection })[selector] ?? null,
        querySelectorAll: selector => ({ '.scenes--studio .scene': scenes, '.service-card': [card] })[selector] ?? [],
        documentElement: { classList: { toggle: (_, value) => changes.push(value) } },
      },
    })
    frames.shift()()
    assert.equal(variables.get('--compare-mask'), '100%')
    assert.ok(Number(scenes[0].props.get('--scene-scale')) > 1)
    assert.equal(cardProps.get('--angle-x'), '12%')
    if (viewport >= 700) assert.equal(protection.dataset.stage, '0')
    position -= distance / 2
    protectionTop -= viewport * 2.6 / 2
    sceneTop -= 200
    events.get('scroll')()
    frames.shift()()
    assert.equal(Number.parseFloat(variables.get('--compare-mask')).toFixed(2), '50.00')
    assert.equal(scenes[1].props.get('--scene-mask'), '0%')
    if (viewport >= 700) assert.equal(protection.dataset.stage, '1')
    position -= distance / 2
    protectionTop -= viewport * 2.6 / 2
    cardTop -= viewport
    sceneTop -= 200
    events.get('scroll')()
    frames.shift()()
    assert.equal(variables.get('--compare-mask'), '0%')
    assert.equal(scenes[2].props.get('--scene-mask'), '0%')
    assert.equal(cardProps.get('--angle-x'), '0%')
    assert.equal(cardProps.get('--drift'), '0%')
    assert.equal(cardProps.get('--scene-scale'), '1')
    if (viewport >= 700) assert.equal(protection.dataset.stage, '2')
    preference.matches = true
    events.get('preference')()
    variables.clear()
    cardProps.clear()
    frames.shift()()
    assert.deepEqual(changes, [true, false])
    assert.equal(variables.size, 0)
    assert.equal(cardProps.size, 0)
    assert.equal(studio.hasAttribute('data-pinned'), false)
  }
})
