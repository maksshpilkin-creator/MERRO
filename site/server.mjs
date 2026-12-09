import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { services } from './content.mjs'

const root = fileURLToPath(new URL('./dist', import.meta.url))
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
}
const emailPattern = /^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d](?:[a-z\d.-]*[a-z\d])?\.[a-z\d]{2,}$/i
const failed = 'Не удалось отправить заявку. Попробуйте ещё раз или свяжитесь со студией по телефону.'
const unavailable = 'Приём заявок через форму пока недоступен. Позвоните в студию или напишите в мессенджер.'

export function resendSender({ RESEND_API_KEY, ENQUIRY_FROM, ENQUIRY_TO } = process.env) {
  if (!RESEND_API_KEY || !ENQUIRY_FROM || !emailPattern.test(ENQUIRY_TO ?? '')) return undefined

  return async ({ name, email, message, service }) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: ENQUIRY_FROM,
        to: [ENQUIRY_TO],
        reply_to: email,
        subject: 'Заявка на детейлинг — Kitty Shine Dtl',
        text: `Имя: ${name}\nEmail: ${email}\n${service ? `Услуга: ${service}\n` : ''}\n${message}`,
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error(`Email provider returned HTTP ${response.status}`)
    }
    if (typeof (await response.json()).id !== 'string') throw new Error('Email provider did not return a message ID')
  }
}

function formResult(req, res, status, message) {
  if (req.headers.accept?.includes('application/json')) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ message }))
    return
  }
  res.writeHead(status, { 'Content-Type': mime['.html'], 'Cache-Control': 'no-store' })
  res.end(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Заявка — Kitty Shine Dtl</title><link rel="stylesheet" href="/style.css">
    <main class="wrap section"><h1>Заявка на детейлинг</h1><p>${message}</p>
    <a class="text-link" href="/#enquire">К разделу записи</a></main></html>`)
}

function isSameSite(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false
  if (!req.headers.origin) return true
  try {
    return new URL(req.headers.origin).host === req.headers.host
  } catch {
    return false
  }
}

async function submit(req, res, send, rateLimit) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return formResult(req, res, 405, 'Используйте форму записи.')
  }
  if (!isSameSite(req)) return formResult(req, res, 403, 'Откройте форму на сайте студии.')
  if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') {
    return formResult(req, res, 415, 'Обновите страницу и повторите отправку.')
  }

  const maxBytes = 18000
  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > maxBytes) {
      res.setHeader('Connection', 'close')
      return formResult(req, res, 413, 'Сократите сообщение и отправьте его ещё раз.')
    }
    chunks.push(chunk)
  }
  const fields = new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
  const name = fields.get('name')?.trim() ?? ''
  const email = fields.get('email')?.trim() ?? ''
  const message = fields.get('message')?.trim() ?? ''
  const serviceSlug = fields.get('service')
  const service = services.find(({ slug }) => slug === serviceSlug)
  if (name.length < 2 || name.length > 80 || /[\r\n]/.test(name) ||
      email.length > 200 || !emailPattern.test(email) || message.length < 5 || message.length > 1500) {
    return formResult(req, res, 422, 'Проверьте имя, email и сообщение. Заполните все три поля.')
  }
  if (serviceSlug && !service) return formResult(req, res, 422, 'Выберите услугу из списка или оставьте это поле пустым.')
  if (fields.get('website')) return formResult(req, res, 400, 'Проверьте данные в форме и повторите отправку.')
  if (!send) return formResult(req, res, 503, unavailable)
  if (!rateLimit(req.socket.remoteAddress, email)) {
    res.setHeader('Retry-After', '60')
    return formResult(req, res, 429, 'Слишком много попыток. Попробуйте чуть позже или позвоните в студию.')
  }
  try {
    await send(service ? { name, email, message, service: service.title } : { name, email, message })
    return formResult(req, res, 202, 'Заявка отправлена. Ответим на указанный email.')
  } catch {
    return formResult(req, res, 502, failed)
  }
}

function rangeFor(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  if (!match || (!match[1] && !match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  return Number.isSafeInteger(start) && start <= end && start < size ? { start, end } : null
}

async function staticPage(req, res, path) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const relative = extname(path) ? path : `${path.replace(/\/$/, '')}/index.html`
  let file = resolve(root, `.${relative}`)
  let type = mime[extname(file)]
  let info = type && file.startsWith(root + sep) ? await stat(file).catch(() => null) : null
  let status = 200
  if (!info?.isFile()) {
    file = resolve(root, '404.html')
    type = mime['.html']
    info = await stat(file)
    status = 404
  }
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'no-cache')
  let range
  if (extname(file) === '.mp4') {
    res.setHeader('Accept-Ranges', 'bytes')
    if (req.headers.range) {
      range = rangeFor(req.headers.range, info.size)
      if (!range) {
        res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end()
        return
      }
      status = 206
      res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${info.size}`)
    }
  }
  res.writeHead(status, { 'Content-Length': range ? range.end - range.start + 1 : info.size })
  if (req.method === 'HEAD') res.end()
  else await pipeline(createReadStream(file, range), res)
}

export function createSite(send = resendSender()) {
  const attempts = new Map()
  const rateLimit = (ip, email) => {
    const now = Date.now()
    for (const [key, entry] of attempts) {
      if (entry.expires <= now) attempts.delete(key)
    }
    const keys = [`ip:${ip}`, `email:${email.toLowerCase()}`]
    if (keys.some(key => (attempts.get(key)?.count ?? 0) >= 5)) return false
    for (const key of keys) {
      const current = attempts.get(key)
      if (current) current.count++
      else attempts.set(key, { count: 1, expires: now + 60_000 })
    }
    return true
  }

  return createServer({ requestTimeout: 15_000 }, async (req, res) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src https://yandex.ru/map-widget/v1/; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'")
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      if (path === '/api/enquiry') await submit(req, res, send, rateLimit)
      else await staticPage(req, res, path)
    } catch (error) {
      if (res.destroyed || res.writableEnded) return
      if (res.headersSent) res.destroy()
      else res.writeHead(error instanceof URIError ? 400 : 500).end()
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT ?? 4173)
  const host = process.env.HOST ?? '127.0.0.1'
  createSite().listen(port, host, () => console.log(`Kitty Shine Dtl: http://${host}:${port}`))
}
