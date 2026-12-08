import { cp, mkdir, writeFile } from 'node:fs/promises'
import { contacts, faq, images, services, studio } from './content.mjs'

const description = 'Профессиональный детейлинг, полировка и керамическая защита автомобилей в Санкт-Петербурге.'
const brand = 'Kitty Shine Dtl'
const opening = 'Безупречный блеск. Защита в каждой детали.'
const nav = `<a href="/#services">Услуги</a><a href="/#studio">О студии</a><a href="/#enquire">Запись</a>`
const actionLink = (label, href) => `<a class="button" href="${href}"><span>${label}</span><span class="action-arrow" aria-hidden="true">↗</span></a>`
const booking = (label = 'Записаться на детейлинг') => actionLink(label, '/#enquire')
const photo = (name, eager = false) => `<img src="/media/${name}.webp" alt="${images[name]}" decoding="async"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}>`

function document(title, summary, content) {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${summary}">
  <title>${title}</title>
  <link rel="stylesheet" href="/style.css">
  <script src="/site.js" defer></script>
</head>
<body>
  <a class="skip" href="#main">К содержанию</a>
  <header class="header wrap">
    <a class="wordmark" href="/">${brand}</a>
    <details class="mobile-nav">
      <summary>Меню <span class="menu-grille" aria-hidden="true"></span></summary>
      <nav aria-label="Основное меню">${nav}</nav>
    </details>
  </header>
  <main id="main">${content}</main>
  <footer class="footer">
    <div class="wrap footer-grid">
      <div><a class="wordmark" href="/">${brand}</a><p>Детейлинг и полировка кузова</p></div>
      <nav aria-label="В подвале">${nav}</nav>
      <address><a href="${contacts.tel}">${contacts.phone}</a><a href="${contacts.maps}">${contacts.address}</a></address>
    </div>
  </footer>
</body>
</html>`
}

function scenes(items, variant) {
  return `<div class="scenes scenes--${variant}"><div class="scene-deck">${items.map(([name, title, copy]) => `
    <article class="scene"><div class="scene-panel">
      <div class="scene-photo">${photo(name)}</div>
      <div class="scene-copy"><h3>${title}</h3><p>${copy}</p></div>
    </div></article>`).join('')}
    <div class="scene-rail" aria-hidden="true"></div></div>
  </div>`
}

function enquiries() {
  return `<section class="booking booking--enquiry" id="enquire" aria-labelledby="enquire-title">
    <div class="wrap booking-grid">
      <div>
        <h2 id="enquire-title">Запись на детейлинг</h2>
        <p>Выберите удобный способ связи, чтобы уточнить стоимость и подобрать время.</p>
        <div class="contact-links">
          ${actionLink(contacts.phone, contacts.tel)}
          ${actionLink('WhatsApp', contacts.whatsapp)}
          ${actionLink('MAX', contacts.max)}
        </div>
        <a class="text-link" href="${contacts.maps}gallery/">Посмотреть фото работ <span aria-hidden="true">↗</span></a>
      </div>
      <form class="enquiry" action="/api/enquiry" method="post">
        <h3>Оставить заявку</h3>
        <label>Имя<input name="name" autocomplete="name" placeholder="Как к вам обращаться" required minlength="2" maxlength="80"></label>
        <label>Email для ответа<input name="email" type="email" autocomplete="email" placeholder="name@example.com" required maxlength="200"></label>
        <label>Что хотите сделать?<textarea name="message" rows="3" placeholder="Например, полировка кузова" required minlength="5" maxlength="1500"></textarea></label>
        <div hidden><label>Сайт<input name="website" tabindex="-1" autocomplete="off"></label></div>
        <button class="button" type="submit">Отправить заявку</button>
        <p class="form-status" role="status"></p>
      </form>
    </div>
  </section>`
}

const home = document(`${brand} — детейлинг в Санкт-Петербурге`, description, `
  <section class="hero wrap" aria-labelledby="hero-title">
    <div class="hero-copy">
      <h1 id="hero-title" aria-label="${opening}">${opening.split(' ').map((word, index) => `<span aria-hidden="true" style="--word:${index}">${word}</span>`).join(' ')}</h1>
      <div class="hero-aside">
        <p>${description}</p>
        ${booking()}
        <a class="rating" href="${contacts.maps}"><span aria-hidden="true">★</span> 5,0 на Яндекс Картах · 46 отзывов</a>
      </div>
    </div>
    <div class="hero-media">
      <video muted loop playsinline preload="metadata" poster="/media/hero-merro.webp" aria-label="Светлое спортивное купе в студии" width="1920" height="1080">
        <source src="/media/hero-merro.mp4" type="video/mp4">
      </video>
      <button class="video-toggle" type="button" hidden>Воспроизвести видео</button>
    </div>
  </section>
  <section class="comparison section" aria-labelledby="comparison-title">
    <div class="wrap section-head">
      <h2 id="comparison-title">Капот до и после полировки</h2>
      <p>Иллюстрация эффекта полировки на одном участке кузова.</p>
    </div>
    <div class="compare-track wrap">
      <div class="compare">
        <figure><img src="/media/hood-before.webp" alt="На тёмном капоте видны мелкие царапины и мутные отражения" width="1440" height="1080" decoding="async" loading="lazy"><figcaption>До полировки</figcaption></figure>
        <figure><img src="/media/hood-after.webp" alt="На том же участке капота отражения стали чётче" width="1440" height="1080" decoding="async" loading="lazy"><figcaption>После полировки</figcaption></figure>
        <div class="compare-edge" aria-hidden="true"></div>
        <div class="compare-labels" aria-hidden="true"><span>До полировки</span><span>После полировки</span></div>
      </div>
    </div>
  </section>
  <section class="wrap section" id="services">
    <div class="section-head">
      <h2>Услуги детейлинга</h2>
      <p>Полировка кузова и керамика, защита плёнкой и уход за салоном. Стоимость каждой услуги — по запросу.</p>
    </div>
    <div class="services">${services.map(service => `
      <a class="service-card" href="/treatments/${service.slug}">
        <div class="service-photo">${(service.cardImages ?? [service.image]).map(image => `<div class="service-image">${photo(image)}</div>`).join('')}</div>
        <div class="service-copy"><h3>${service.title}</h3><p>${service.summary}</p><span class="text-link">Подробнее <span class="action-arrow" aria-hidden="true">↗</span></span></div>
      </a>`).join('')}
    </div>
  </section>
  <section class="protection section">
    <div class="wrap">
      <div class="section-head">
        <h2>Защита кузова</h2>
        <p>Керамика упрощает уход за кузовом, а плёнка защищает уязвимые детали от мелких сколов.</p>
      </div>
      <div class="protection-story"><div class="protection-deck">
        ${layerDiagram()}
        <div class="facts">
          <article>${layerDiagram('ceramic')}<h3>Керамика для блеска</h3><p>Покрытие усиливает блеск и облегчает регулярную мойку.</p></article>
          <article>${layerDiagram('film')}<h3>Плёнка от сколов</h3><p>Прозрачная плёнка защищает детали от мелких царапин и сколов. Обсудим, какие зоны закрыть.</p></article>
          <article>${layerDiagram('both')}<h3>Плёнка и керамика вместе</h3><p>Плёнка защищает детали от мелких повреждений. Совместимое керамическое покрытие упрощает уход.</p></article>
        </div>
        <div class="protection-rail" aria-hidden="true"></div>
      </div></div>
      ${booking('Подобрать защиту')}
    </div>
  </section>
  <section class="wrap section" id="studio">
    <div class="section-head">
      <h2>О студии</h2>
      <p>Бережно работаем с кузовом и салоном, используем качественные материалы и подбираем уход под состояние автомобиля.</p>
    </div>
    ${scenes(studio, 'studio')}
    <div class="visit">
      <div><h3>Как нас найти</h3><p>${contacts.address}</p><a class="text-link" href="${contacts.maps}">Открыть в Яндекс Картах <span aria-hidden="true">↗</span></a></div>
      <div><h3>Перед визитом</h3><p>Принимаем по предварительной записи. Напишите модель автомобиля и какую услугу хотите заказать.</p></div>
    </div>
  </section>
  <section class="faq section" id="faq">
    <div class="wrap section-head">
      <h2>Вопросы перед визитом</h2>
      <div class="questions">${faq.map(([question, answer]) => `<details><summary>${question}</summary><p>${answer}</p></details>`).join('')}</div>
    </div>
  </section>
  ${enquiries()}`)

function layerDiagram(variant = 'stack') {
  const paint = '105 346 430 210 750 347 422 500'
  return `<div class="layer-diagram layer-diagram--${variant}" aria-hidden="true">
    <svg viewBox="0 0 860 620" width="100%" height="100%" focusable="false">
      <defs>
        <linearGradient id="${variant}-paint" x2="1" y2="1">
          <stop stop-color="#86929a"/><stop offset=".2" stop-color="#465159"/><stop offset=".55" stop-color="#15212b"/><stop offset=".72" stop-color="#65727a"/><stop offset="1" stop-color="#26353f"/>
        </linearGradient>
        <linearGradient id="${variant}-edge" x2="0" y2="1"><stop stop-color="#687880"/><stop offset="1" stop-color="#172127"/></linearGradient>
        <linearGradient id="${variant}-film" x1="0" y1="1" x2="1" y2="0">
          <stop stop-color="#578b9f" stop-opacity=".1"/><stop offset=".5" stop-color="#578b9f" stop-opacity=".38"/><stop offset="1" stop-color="#eaf2f7" stop-opacity=".62"/>
        </linearGradient>
        <linearGradient id="${variant}-ceramic" x2="1" y2="1">
          <stop stop-color="#fff" stop-opacity=".72"/><stop offset=".25" stop-color="#578b9f" stop-opacity=".12"/><stop offset=".65" stop-color="#f3f9fc" stop-opacity=".48"/><stop offset="1" stop-color="#578b9f" stop-opacity=".1"/>
        </linearGradient>
        <radialGradient id="${variant}-shadow"><stop stop-opacity=".5"/><stop offset="1" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse cx="430" cy="526" rx="340" ry="64" fill="url(#${variant}-shadow)"/>
      <path d="M105 346 422 500 750 347 750 373 422 526 105 372Z" fill="url(#${variant}-edge)" stroke="#697a85"/>
      <polygon points="${paint}" fill="url(#${variant}-paint)" stroke="#97a6af"/>
      <path d="M105 354 422 509 750 355" fill="none" stroke="#0b1318" stroke-width="2"/>
      <path d="M105 362 422 517 750 364" fill="none" stroke="#b0bec6" stroke-opacity=".3"/>
      <g class="layer--film">
        <polygon points="${paint}" fill="url(#${variant}-film)" stroke="#c8d9e5" stroke-width="1.4"/>
        <path d="M105 346 422 500 750 347 750 354 422 507 105 353Z" fill="#578b9f" fill-opacity=".2" stroke="#b9cdd9" stroke-opacity=".55"/>
        <path d="M430 210 422 500 M154 365 480 231" fill="none" stroke="#fff" stroke-opacity=".23"/>
      </g>
      <g class="layer--ceramic">
        <polygon points="${paint}" fill="url(#${variant}-ceramic)" stroke="#f5fbff" stroke-width=".85"/>
        <path d="M105 346 422 500 750 347" fill="none" stroke="white" stroke-width="2.2" stroke-opacity=".8"/>
        <path d="M129 336 445 485" fill="none" stroke="white" stroke-opacity=".2"/>
      </g>
    </svg>
  </div>`
}

function servicePage(service) {
  return document(`${service.title} — ${brand}`, service.summary, `
    <section class="wrap service-hero section">
      <a class="text-link" href="/#services">← Все услуги</a>
      <div class="service-intro">
        <div>
          <p class="category">${service.category}</p>
          <h1>${service.title}</h1>
          <p>${service.description}</p>
          ${booking('Уточнить стоимость')}
          <dl class="service-facts">
            <div><dt>Стоимость</dt><dd>По запросу</dd></div>
            <div><dt>Когда подходит</dt><dd>${service.suitable}</dd></div>
          </dl>
        </div>
        ${photo(service.image, true)}
      </div>
    </section>
    <section class="section">
      <div class="wrap section-head"><h2>Как проходит работа</h2></div>
      ${scenes(service.chapters, 'treatment')}
    </section>
    <section class="protection section">
      <div class="wrap">
        <div class="section-head"><h2>Что важно знать</h2></div>
        <dl class="facts">${['Что входит', 'Что ожидать', 'Уход после визита'].map((label, index) => `<div><dt>${label}</dt><dd>${service.notes[index]}</dd></div>`).join('')}</dl>
      </div>
    </section>
    <section class="booking"><div class="wrap section-head">
      <h2>Запись на детейлинг</h2>
      <div><p>Пришлите модель машины, фото и название услуги. Подскажем, как начать.</p>${booking('Выбрать способ связи')}</div>
    </div></section>`)
}

const dist = new URL('./dist/', import.meta.url)
await mkdir(dist, { recursive: true })
await cp(new URL('./public/', import.meta.url), dist, { recursive: true })
await writeFile(new URL('index.html', dist), home)
await writeFile(new URL('404.html', dist), document(`Страница не найдена — ${brand}`, 'Страница не найдена.', `
  <section class="wrap section missing"><h1>Страница не найдена</h1>
  <a class="button" href="/#services">Посмотреть услуги</a></section>`))
for (const service of services) {
  const dir = new URL(`treatments/${service.slug}/`, dist)
  await mkdir(dir, { recursive: true })
  await writeFile(new URL('index.html', dir), servicePage(service))
}
