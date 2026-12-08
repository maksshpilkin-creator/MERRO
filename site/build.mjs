import { cp, mkdir, writeFile } from 'node:fs/promises'
import { contacts, faq, images, services, studio } from './content.mjs'

const description = 'Профессиональный детейлинг, полировка и керамическая защита автомобилей в Санкт-Петербурге.'
const brand = 'Kitty Shine Dtl'
const nav = `<a href="/#services">Услуги</a><a href="/#studio">О студии</a><a href="/#enquire">Запись</a>`
const booking = (label = 'Записаться на детейлинг') => `<a class="button" href="/#enquire">${label}<span aria-hidden="true">↗</span></a>`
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
    <nav class="main-nav" aria-label="Основное меню">${nav}</nav>
    <details class="mobile-nav">
      <summary>Меню</summary>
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

function scenes(items) {
  return `<div class="scenes">${items.map(([name, title, copy]) => `
    <article class="scene">
      ${photo(name)}
      <div class="scene-copy"><h3>${title}</h3><p>${copy}</p></div>
    </article>`).join('')}
  </div>`
}

function enquiries() {
  return `<section class="booking" id="enquire">
    <div class="wrap booking-grid">
      <div>
        <h2>Запись на детейлинг</h2>
        <p>Выберите удобный способ связи, чтобы уточнить стоимость и подобрать время.</p>
        <div class="contact-links">
          <a href="${contacts.tel}">${contacts.phone}</a>
          <a href="${contacts.whatsapp}">WhatsApp</a>
          <a href="${contacts.max}">MAX</a>
        </div>
        <a class="text-link" href="${contacts.maps}gallery/">Посмотреть фото работ <span aria-hidden="true">↗</span></a>
      </div>
      <form class="enquiry" action="/api/enquiry" method="post">
        <h3>Оставить заявку</h3>
        <label>Имя<input name="name" autocomplete="name" required minlength="2" maxlength="80"></label>
        <label>Email для ответа<input name="email" type="email" autocomplete="email" required maxlength="200"></label>
        <label>Что хотите сделать?<textarea name="message" rows="3" required minlength="5" maxlength="1500"></textarea></label>
        <div hidden><label>Сайт<input name="website" tabindex="-1" autocomplete="off"></label></div>
        <p class="form-note">Укажите email, по которому мы можем ответить на заявку.</p>
        <button class="button" type="submit">Отправить заявку <span aria-hidden="true">↗</span></button>
        <p class="form-status" role="status"></p>
      </form>
    </div>
  </section>`
}

const home = document(`${brand} — детейлинг в Санкт-Петербурге`, description, `
  <section class="hero wrap" aria-labelledby="hero-title">
    <div class="hero-copy">
      <h1 id="hero-title">Безупречный блеск.<br>Защита в каждой детали.</h1>
      <p>${description}</p>
      ${booking()}
      <a class="rating" href="${contacts.maps}"><span aria-hidden="true">★</span> 5,0 на Яндекс Картах · 46 отзывов</a>
    </div>
    <div class="hero-media">
      <video muted loop playsinline preload="none" poster="/media/hero.webp" aria-label="Серебристое спортивное купе в студии" width="1280" height="560">
        <source src="/media/hero.mp4" type="video/mp4">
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
        ${photo(service.image)}
        <div><h3>${service.title}</h3><p>${service.summary}</p><span class="text-link">Подробнее <span aria-hidden="true">↗</span></span></div>
      </a>`).join('')}
    </div>
  </section>
  <section class="protection section">
    <div class="wrap">
      <div class="section-head">
        <h2>Защита кузова</h2>
        <p>Керамика упрощает уход за кузовом, а плёнка защищает уязвимые детали от мелких сколов.</p>
      </div>
      <dl class="facts">
        <div><dt>Керамика для блеска</dt><dd>Покрытие усиливает блеск и облегчает регулярную мойку.</dd></div>
        <div><dt>Плёнка от сколов</dt><dd>Прозрачная плёнка защищает детали от мелких царапин и сколов. Обсудим, какие зоны закрыть.</dd></div>
        <div><dt>Плёнка и керамика вместе</dt><dd>Плёнка защищает детали от мелких повреждений. Совместимое керамическое покрытие упрощает уход.</dd></div>
      </dl>
      ${booking('Подобрать защиту')}
    </div>
  </section>
  <section class="wrap section" id="studio">
    <div class="section-head">
      <h2>О студии</h2>
      <p>Бережно работаем с кузовом и салоном, используем качественные материалы и подбираем уход под состояние автомобиля.</p>
    </div>
    ${scenes(studio)}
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
    <section class="wrap section">
      <div class="section-head"><h2>Как проходит работа</h2></div>
      ${scenes(service.chapters)}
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
