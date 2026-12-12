import { cp, mkdir, writeFile } from 'node:fs/promises'
import { contacts, faq, images, services, studio } from './content.mjs'

const description = 'Профессиональный детейлинг, полировка и керамическая защита автомобилей в Санкт-Петербурге.'
const brand = 'Kitty Shine Dtl'
const opening = 'Безупречный блеск. Защита в каждой детали.'
const bookingLabel = 'Записаться на детейлинг'
const nav = `<a href="/#services">Услуги</a><a href="/#studio">О студии</a><a href="/#enquire">Запись</a>`
const actionLink = (label, href) => `<a class="button" href="${href}"><span>${label}</span><span class="action-arrow" aria-hidden="true">↗</span></a>`
const booking = (label) => actionLink(label, '/#enquire')
const words = (text) => text.split(' ').map((word, index) => `<span class="motion-word" aria-hidden="true" style="--word:${index}">${word}</span>`).join(' ')
function letters(text) {
  let index = 0
  return text.split(' ').map(word => `<span class="motion-word" aria-hidden="true">${Array.from(word, letter =>
    `<span class="motion-letter" style="--letter:${index++}">${letter}</span>`).join('')}</span>`).join(' ')
}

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
        <img class="booking-coupe" src="/media/white-coupe-poster.webp" alt="" width="800" height="400" loading="lazy" decoding="async">
      </div>
      <form class="enquiry" action="/api/enquiry" method="post">
        <h3>Оставить заявку</h3>
        <label>Имя<input name="name" autocomplete="name" placeholder="Как к вам обращаться" required minlength="2" maxlength="80"></label>
        <label>Email для ответа<input name="email" type="email" autocomplete="email" placeholder="name@example.com" required maxlength="200"></label>
        <label>Услуга
          <select name="service">
            <option value="">Выберите услугу</option>
            ${services.map(({ slug, title }) => `<option value="${slug}">${title}</option>`).join('')}
          </select>
        </label>
        <label>Что хотите сделать?<textarea name="message" rows="3" placeholder="Например, полировка кузова" required minlength="5" maxlength="1500"></textarea></label>
        <div hidden><label>Сайт<input name="website" tabindex="-1" autocomplete="off"></label></div>
        <button class="button" type="submit">Отправить заявку</button>
        <p class="form-status" role="status"></p>
      </form>
    </div>
  </section>`
}

const home = document(`${brand} — детейлинг в Санкт-Петербурге`, description, `
  <div class="intro" aria-hidden="true">
    <svg viewBox="68 60 660 320" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" focusable="false">
      <g>
        <path d="M99 293L100 242Q105 213 145 185C178 164 220 171 290 167C343 125 361 110 407 104C510 91 565 94 637 147Q681 144 695 173"/>
        <path d="M292 167L491 171Q511 107 535 103M520 167Q532 104 555 112Q592 120 615 143Q599 157 520 167Z"/>
        <path d="M98 307Q127 333 417 324C419 158 510 148 503 305L649 272Q658 140 698 193"/>
        <path d="M110 219Q118 243 266 243L410 220M514 192L646 171M529 276L611 250M155 222Q242 185 345 180" stroke-width="4"/>
        <path d="M527 175L537 158Q548 142 576 153Q577 162 546 163L538 176Z" fill="currentColor" stroke="var(--paper)" stroke-width="4"/>
        <path d="M267 251L286 239L411 219L386 235ZM109 217L131 231L133 242L109 231ZM115 306L130 276L281 283L314 318Q179 319 115 306Z" fill="currentColor" stroke="none"/>
        <path d="M429 310C440 365 495 342 491 263C488 191 444 196 432 287M656 280C678 322 718 267 699 215C686 181 670 215 663 254" stroke-width="9"/>
        <path d="M451 312Q474 324 477 257M676 272Q690 263 690 225" stroke-width="4"/>
      </g>
    </svg>
  </div>
  <section class="hero wrap" aria-labelledby="hero-title">
    <div class="hero-copy">
      <div class="hero-title"><h1 id="hero-title" aria-label="${opening}">${words(opening)}</h1></div>
      <div class="hero-aside">
        <p>${description}</p>
        <a class="button" href="/#enquire">
          <span class="hero-action-label"><span class="hero-action-text">${bookingLabel}</span><span class="hero-action-track" aria-hidden="true"><span>${bookingLabel}</span><span>${bookingLabel}</span></span></span>
          <span class="action-arrow" aria-hidden="true">↗</span>
        </a>
        <a class="rating" href="${contacts.maps}"><span aria-hidden="true">★</span> 5,0 на Яндекс Картах · 46 отзывов</a>
      </div>
    </div>
    <picture class="hero-media">
      <source media="(prefers-reduced-motion: no-preference)" srcset="/media/white-coupe-loop.gif">
      <img src="/media/white-coupe-poster.webp" alt="Светлое спортивное купе в студии" width="800" height="400" fetchpriority="high">
    </picture>
  </section>
  <section class="comparison section" aria-labelledby="comparison-title">
    <div class="wrap section-head">
      <h2 id="comparison-title" data-scroll-heading aria-label="Капот до и после полировки">${words('Капот до и после полировки')}</h2>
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
      <h2 data-scroll-heading aria-label="Услуги детейлинга">${words('Услуги детейлинга')}</h2>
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
        <h2 data-scroll-heading="slide-left">Защита кузова</h2>
        <p>Керамика упрощает уход за кузовом, а плёнка защищает уязвимые детали от мелких сколов.</p>
      </div>
      <div class="protection-story"><div class="protection-deck">
        ${layerDiagram()}
        <div class="facts">
          <article>${layerDiagram('ceramic')}<div class="protection-copy"><h3>Керамика для блеска</h3><p>Покрытие усиливает блеск и облегчает регулярную мойку.</p></div></article>
          <article>${layerDiagram('film')}<div class="protection-copy"><h3>Плёнка от сколов</h3><p>Прозрачная плёнка защищает детали от мелких царапин и сколов. Обсудим, какие зоны закрыть.</p></div></article>
          <article>${layerDiagram('both')}<div class="protection-copy"><h3>Плёнка и керамика вместе</h3><p>Плёнка защищает детали от мелких повреждений. Совместимое керамическое покрытие упрощает уход.</p></div></article>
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
  </section>
  <section class="wrap section" id="visit" aria-labelledby="visit-title">
    <h2 id="visit-title">Как нас найти</h2>
    <div class="visit">
      <div>
        <p>${contacts.address}</p>
        ${actionLink('Открыть в Яндекс Картах', contacts.maps)}
        <div class="visit-note"><h3>Перед визитом</h3><p>Принимаем по предварительной записи. Напишите модель автомобиля и какую услугу хотите заказать.</p></div>
      </div>
      <iframe class="visit-map" src="${contacts.mapEmbed.replaceAll('&', '&amp;')}" title="Как добраться до Kitty Shine Dtl — Яндекс Карты" loading="lazy" referrerpolicy="no-referrer" allowfullscreen></iframe>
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
  const scopeImage = service.chapters.at(-1)?.[0] ?? service.image
  return document(`${service.title} — ${brand}`, service.summary, `
    <section class="service-hero" aria-labelledby="treatment-title">
      <div class="service-cover">${photo(service.image, true)}</div>
      <div class="wrap service-opening">
        <a class="text-link" href="/#services">← Все услуги</a>
        <p class="category">${service.category}</p>
        <h1 id="treatment-title" data-page-heading="slide-up">${service.title}</h1>
      </div>
    </section>
    <section class="section">
      <div class="wrap service-details">
        <dl class="service-facts">
          <div><dt>Стоимость</dt><dd>По запросу</dd></div>
          <div><dt>Когда подходит</dt><dd>${service.suitable}</dd></div>
        </dl>
        <div class="service-description">
          <p>${service.description}</p>
          ${booking('Уточнить стоимость')}
        </div>
      </div>
    </section>
    <section class="section">
      <div class="wrap section-head"><h2>Как проходит работа</h2></div>
      ${scenes(service.chapters, 'treatment')}
    </section>
    <section class="section">
      <div class="wrap service-details">
        <div class="service-scope"><h2>Что важно знать</h2>${photo(scopeImage)}</div>
        <dl class="facts">${['Что входит', 'Что ожидать', 'Уход после визита'].map((label, index) => `<div><dt>${label}</dt><dd>${service.notes[index]}</dd></div>`).join('')}</dl>
      </div>
    </section>
    <section class="booking"><div class="wrap section-head">
      <h2 data-scroll-heading="slide-up">Запись на детейлинг</h2>
      <div><p>Пришлите модель машины, фото и название услуги. Подскажем, как начать.</p>${booking('Выбрать способ связи')}</div>
    </div></section>`)
}

const dist = new URL('./dist/', import.meta.url)
await mkdir(dist, { recursive: true })
await cp(new URL('./public/', import.meta.url), dist, { recursive: true })
await writeFile(new URL('index.html', dist), home)
await writeFile(new URL('404.html', dist), document(`Страница не найдена — ${brand}`, 'Страница не найдена.', `
  <section class="wrap section missing"><h1 aria-label="Страница не найдена">${letters('Страница не найдена')}</h1>
  <a class="button" href="/#services">Посмотреть услуги</a></section>`))
for (const service of services) {
  const dir = new URL(`treatments/${service.slug}/`, dist)
  await mkdir(dir, { recursive: true })
  await writeFile(new URL('index.html', dir), servicePage(service))
}
