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
    assert.equal(html.includes('class="intro" aria-hidden="true"'), route === '/')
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
      const options = html.match(/<select name="service">([\s\S]*?)<\/select>/)?.[1] ?? ''
      assert.deepEqual([...options.matchAll(/<option value="([^"]*)">/g)].map(([, value]) => value), ['', 'refine', 'protect', 'maintain'])
      assert.match(html, /class="booking-coupe" src="\/media\/white-coupe-poster\.webp"/)
      assert.match(html, /<iframe[^>]+src="https:\/\/yandex\.ru\/map-widget\/v1\/\?ol=biz&amp;oid=44692256518&amp;[^"]+"[^>]+title="[^"]+"/)
      assert.match(response.headers.get('content-security-policy'), /frame-src https:\/\/yandex\.ru\/map-widget\/v1\/;/)
      const heroMedia = html.match(/<picture class="hero-media">(.*?)<\/picture>/s)?.[1] ?? ''
      assert.match(heroMedia, /<source media="\(prefers-reduced-motion: no-preference\)" srcset="\/media\/white-coupe-loop\.gif">/)
      assert.match(heroMedia, /<img src="\/media\/white-coupe-poster\.webp"[^>]+width="800" height="400" fetchpriority="high">/)
      assert.doesNotMatch(html, /hero-motion-toggle|Запустить анимацию|Остановить анимацию/)
      assert.equal([...html.matchAll(/data-scroll-heading\b/g)].length, 3)
      assert.match(html, /<h2 data-scroll-heading="slide-left">Защита кузова<\/h2>/)
      assert.match(html, /<span class="hero-action-track" aria-hidden="true">/)
    } else {
      assert.match(html, /<section class="service-hero" aria-labelledby="treatment-title">/)
      assert.match(html, /<div class="service-cover"><img[^>]+fetchpriority="high"/)
      assert.match(html, /<h1 id="treatment-title" data-page-heading="slide-up">/)
      assert.match(html, /<h2 data-scroll-heading="slide-up">Запись на детейлинг<\/h2>/)
    }
    const assets = [...new Set([...html.matchAll(/(?:src|poster)="(\/[^"]+)"/g)].map(match => match[1]))]
    for (const asset of assets) assert.equal((await fetch(url + asset, { method: 'HEAD' })).status, 200, asset)
  }
  const missing = await fetch(url + '/treatments/missing')
  assert.equal(missing.status, 404)
  const missingHtml = await missing.text()
  assert.match(missingHtml, /<h1 aria-label="Страница не найдена">/)
  assert.equal([...missingHtml.matchAll(/class="motion-letter"/g)].length, 'Страницаненайдена'.length)
  const range = await fetch(url + '/media/hero-merro.mp4', { headers: { Range: 'bytes=0-31' } })
  assert.equal(range.status, 206)
  assert.match(range.headers.get('content-range'), /^bytes 0-31\//)
  assert.equal((await range.arrayBuffer()).byteLength, 32)
  assert.equal((await fetch(url + '/fonts/manrope-600.woff2', { method: 'HEAD' })).headers.get('content-type'), 'font/woff2')
  const gif = await fetch(url + '/media/white-coupe-loop.gif')
  assert.equal(gif.status, 200)
  assert.equal(gif.headers.get('content-type'), 'image/gif')
  assert.equal(Buffer.from(await gif.arrayBuffer(), 0, 6).toString('ascii'), 'GIF89a')
  for (const font of ['barlow-condensed-latin-500', 'roboto-condensed-cyrillic']) {
    const response = await fetch(url + `/fonts/${font}.woff2`, { method: 'HEAD' })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'font/woff2')
  }
})

test('hero GIF falls back on error and scroll effects respond to visibility and motion preferences', async () => {
  const script = await readFile(new URL('./public/site.js', import.meta.url), 'utf8')
  const poster = '/media/white-coupe-poster.webp'
  const animation = '/media/white-coupe-loop.gif'
  const motionListeners = []
  const preference = { matches: true, addEventListener: (_, listener) => motionListeners.push(listener) }
  const intersections = new Map()
  const visibilityListeners = []
  const pageClasses = new Set()
  let onImageError
  let animationRemoved = false
  const image = {
    currentSrc: `http://localhost${poster}`,
    addEventListener: (type, listener) => { if (type === 'error') onImageError = listener },
  }
  const source = { getAttribute: () => animation, remove: () => { animationRemoved = true } }
  const heroMedia = { querySelector: selector => selector === 'img' ? image : source }
  const watchedElement = () => {
    const attributes = new Set()
    return {
      attributes,
      setAttribute: name => attributes.add(name),
      toggleAttribute: (name, enabled) => enabled ? attributes.add(name) : attributes.delete(name),
    }
  }
  const label = watchedElement()
  const heading = watchedElement()
  const elements = { '.hero-media': heroMedia, '.hero-action-label': label }
  const document = {
    hidden: false,
    querySelector: selector => elements[selector] ?? null,
    querySelectorAll: selector => selector === '[data-scroll-heading]' ? [heading] : [],
    addEventListener: (type, listener) => { if (type === 'visibilitychange') visibilityListeners.push(listener) },
    documentElement: { classList: { toggle: (name, enabled) => enabled ? pageClasses.add(name) : pageClasses.delete(name) } },
  }
  runInNewContext(script, {
    document,
    window: { IntersectionObserver: true },
    IntersectionObserver: class {
      constructor(listener) { this.listener = listener }
      observe(target) { intersections.set(target, this.listener) }
      unobserve(target) { intersections.delete(target) }
    },
    innerWidth: 1200,
    innerHeight: 900,
    requestAnimationFrame: () => 1,
    addEventListener() {},
    matchMedia: () => preference,
  })
  const setVisible = (target, visible) => intersections.get(target)([{ target, isIntersecting: visible, intersectionRatio: visible ? 1 : 0 }])
  onImageError()
  assert.equal(animationRemoved, false)
  image.currentSrc = `http://localhost${animation}`
  onImageError()
  assert.equal(animationRemoved, true)
  assert.ok(label.attributes.has('data-roll-ready'))
  assert.ok(heading.attributes.has('data-reveal-ready'))
  setVisible(heading, true)
  assert.ok(heading.attributes.has('data-revealed'))
  assert.equal(intersections.has(heading), false)
  setVisible(label, true)
  assert.ok(label.attributes.has('data-rolling'))
  assert.equal(pageClasses.has('enhanced-motion'), false)
  preference.matches = false
  motionListeners.forEach(listener => listener())
  assert.ok(pageClasses.has('enhanced-motion'))
  document.hidden = true
  visibilityListeners.forEach(listener => listener())
  assert.equal(label.attributes.has('data-rolling'), false)
  document.hidden = false
  visibilityListeners.forEach(listener => listener())
  assert.ok(label.attributes.has('data-rolling'))
  setVisible(label, false)
  assert.equal(label.attributes.has('data-rolling'), false)
})

test('intro waits for the sweep, fonts and coupe, but yields to the CSS deadline and user input', async () => {
  const script = await readFile(new URL('./public/site.js', import.meta.url), 'utf8')
  const css = await readFile(new URL('./public/style.css', import.meta.url), 'utf8')
  assert.match(css, /animation: unveil 180ms ease-in-out 820ms forwards/)
  const flush = () => new Promise(resolve => setImmediate(resolve))
  function start(hash = '') {
    const [fonts, image, sweep, exit] = Array.from({ length: 4 }, () => Promise.withResolvers())
    const timing = { delay: 820 }
    const events = new EventTarget()
    const intro = {
      isConnected: true, remove() { this.isConnected = false },
      setAttribute() {}, addEventListener() {},
      querySelector: () => ({ getAnimations: () => [{ finished: sweep.promise }] }),
      getAnimations: () => [{
        currentTime: 450, finished: exit.promise,
        effect: { getTiming: () => timing, updateTiming: change => Object.assign(timing, change) },
      }],
    }
    const media = { querySelector: () => ({ addEventListener() {}, decode: () => image.promise }) }
    runInNewContext(script, {
      document: {
        fonts: { ready: fonts.promise }, documentElement: { classList: { toggle() {} } },
        querySelector: selector => ({ '.intro': intro, '.hero-media': media })[selector],
        querySelectorAll: () => [], addEventListener() {},
      },
      location: { hash }, performance, AbortController, scrollY: 0, innerWidth: 1200, innerHeight: 900,
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      addEventListener: events.addEventListener.bind(events), requestAnimationFrame: () => 1,
    })
    return { intro, timing, events, fonts, image, sweep, exit }
  }
  const ready = start()
  ready.fonts.resolve()
  ready.image.resolve()
  await flush()
  assert.equal(ready.timing.delay, 820)
  ready.sweep.resolve()
  await flush()
  assert.equal(ready.timing.delay, 450)
  const failed = start()
  failed.sweep.resolve()
  failed.fonts.resolve()
  failed.image.reject(new Error('GIF unavailable'))
  await flush()
  assert.equal(failed.timing.delay, 450)
  const slow = start()
  slow.sweep.resolve()
  slow.fonts.resolve()
  await flush()
  assert.equal(slow.timing.delay, 820)
  slow.exit.resolve()
  await flush()
  assert.equal(slow.intro.isConnected, false)
  assert.equal(start('#enquire').intro.isConnected, false)
  ready.events.dispatchEvent(new Event('keydown'))
  assert.equal(ready.intro.isConnected, false)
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
  assert.equal((await post({ ...enquiry, service: 'unknown' })).status, 422)
  assert.equal((await post({ ...enquiry, website: 'bot.example.net' })).status, 400)
  assert.equal((await post({ ...enquiry, message: 'a'.repeat(19000) })).status, 413)
  assert.deepEqual(received, [])
  assert.equal((await post(enquiry)).status, 202)
  assert.deepEqual(received, [enquiry])
  assert.equal((await post({ ...enquiry, service: 'refine' })).status, 202)
  assert.deepEqual(received[1], { ...enquiry, service: 'Полировка кузова' })
  for (let attempt = 0; attempt < 3; attempt++) assert.equal((await post(enquiry)).status, 202)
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
    assert.equal(cardProps.get('--angle-x'), '16%')
    assert.equal(cardProps.get('--drift'), '28px')
    assert.equal(cardProps.get('--scene-scale'), '1.12')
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
    cardTop = -300
    sceneTop -= 200
    events.get('scroll')()
    frames.shift()()
    assert.equal(variables.get('--compare-mask'), '0%')
    assert.equal(scenes[2].props.get('--scene-mask'), '0%')
    assert.equal(cardProps.get('--angle-x'), '0%')
    assert.equal(cardProps.get('--drift'), '-28px')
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
