const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const comparison = document.querySelector('.compare-track')
const studio = document.querySelector('.scenes--studio')
const treatment = document.querySelector('.scenes--treatment')
const studioScenes = [...document.querySelectorAll('.scenes--studio .scene')]
const treatmentScenes = [...document.querySelectorAll('.scenes--treatment .scene')]
const cards = [...document.querySelectorAll('.service-card')]
const protection = document.querySelector('.protection-story')
const layers = protection ? [...protection.querySelectorAll('.facts > article')] : []
const clamp = (value) => Math.min(1, Math.max(0, value))
const step = (value, start, end) => clamp((value - start) / (end - start))
const ease = (value, start, end) => {
  const amount = step(value, start, end)
  return amount * amount * (3 - 2 * amount)
}
const interpolate = (value, stops, outputs) => {
  for (let index = 1; index < stops.length; index++) {
    if (value <= stops[index]) {
      return outputs[index - 1] + (outputs[index] - outputs[index - 1]) * step(value, stops[index - 1], stops[index])
    }
  }
  return outputs.at(-1)
}
let frame = 0

function updateCards() {
  for (const card of cards) {
    const { top, height } = card.querySelector('.service-photo').getBoundingClientRect()
    const progress = clamp((innerHeight - top) / (innerHeight + height))
    const corner = 1 - step(progress, 0, .42)
    card.style.setProperty('--angle-x', `${corner * 16}%`)
    card.style.setProperty('--angle-y', `${corner * 20}%`)
    card.style.setProperty('--drift', `${28 - progress * 56}px`)
    card.style.setProperty('--scene-scale', interpolate(progress, [0, .45, 1], [1.12, 1.02, 1]))
  }
}

function updateStudio() {
  if (!studio?.hasAttribute('data-pinned')) return
  const track = studio.getBoundingClientRect()
  const progress = clamp((112 - track.top) / Math.max(1, track.height - studio.firstElementChild.offsetHeight))
  const photographs = [1, ease(progress, .22, .38), ease(progress, .63, .79)]
  const captions = [
    1 - ease(progress, .23, .30),
    ease(progress, .30, .38) * (1 - ease(progress, .64, .71)),
    ease(progress, .71, .79),
  ]
  studio.style.setProperty('--rail', Math.max(.02, progress))
  for (const [index, scene] of studioScenes.entries()) {
    const opacity = captions[index]
    scene.style.setProperty('--scene-mask', `${(1 - photographs[index]) * 100}%`)
    scene.style.setProperty('--scene-scale', 1.035 - (index === 0 ? progress : photographs[index]) * .035)
    scene.style.setProperty('--copy-opacity', opacity)
    scene.style.setProperty('--copy-x', `${(1 - opacity) * 22}px`)
    scene.querySelector('.scene-copy').setAttribute('aria-hidden', String(opacity < .5))
  }
}

function updateTreatment() {
  if (!treatment?.hasAttribute('data-pinned')) return
  const progress = Math.max(0, (104 - treatment.getBoundingClientRect().top) / (innerHeight - 104))
  for (const [index, scene] of treatmentScenes.entries()) {
    const interval = progress - index * 1.48
    const advance = clamp(interval / 1.48)
    const recess = index < 2 ? clamp(interval - .48) : 0
    scene.style.setProperty('--panel-scale', 1 - recess * .035)
    scene.style.setProperty('--panel-radius', `${recess * 24}px`)
    scene.style.setProperty('--panel-brightness', 1 - recess * .16)
    scene.style.setProperty('--scene-scale', index === 1 ? 1.07 : 1.07 - advance * .07)
    scene.style.setProperty('--photo-x', index === 1 ? `${(advance - 1) * 2}%` : '0%')
    scene.style.setProperty('--copy-y', `${-recess * 24}px`)
  }
}

function updateProtection() {
  if (!protection) return
  if (!protection.hasAttribute('data-pinned')) {
    for (const layer of layers) {
      const { top, height } = layer.getBoundingClientRect()
      const interval = step(innerHeight * .95 - top, 0, height + innerHeight * .7)
      const spread = step(interval, 0, .36)
      layer.style.setProperty('--mobile-film-depth', `${-12 - spread * 84}px`)
      layer.style.setProperty('--mobile-ceramic-depth', `${-24 - spread * (layer === layers.at(-1) ? 166 : 126)}px`)
      layer.style.setProperty('--copy-y', `${44 * (1 - step(interval, 0, .4))}px`)
    }
    return
  }
  const progress = clamp((100 - protection.getBoundingClientRect().top) / (innerHeight * 2.6))
  const active = progress < .32 ? 0 : progress < .66 ? 1 : 2
  protection.dataset.stage = String(active)
  protection.style.setProperty('--rail', progress)
  protection.style.setProperty('--film-depth', `${interpolate(progress, [0, .22, .42, .62, .86], [-30, -30, -110, -110, -96])}px`)
  protection.style.setProperty('--ceramic-depth', `${interpolate(progress, [0, .18, .29, .38, .61, .74], [-90, -150, -150, -135, -135, -190])}px`)
  protection.style.setProperty('--film-opacity', step(progress, .26, .36))
  protection.style.setProperty('--ceramic-opacity', Math.max(1 - step(progress, .25, .34), step(progress, .60, .72)))
  for (const [index, layer] of layers.entries()) {
    const start = [0, .27, .61][index]
    const end = [.35, .69, 1][index]
    const enter = index === 0 ? 1 : step(progress, start, start + .07)
    const exit = index === 2 ? 0 : step(progress, end - .04, end)
    layer.style.setProperty('--copy-opacity', Math.min(enter, 1 - exit))
    layer.style.setProperty('--copy-y', `${(1 - enter) * 36 - exit * 28}px`)
    layer.setAttribute('aria-hidden', String(index !== active))
  }
}

function updateLayout() {
  const motion = !reducedMotion.matches
  const mobile = innerWidth < 810
  const cardHeight = Math.min(mobile ? 720 : 680, innerHeight - (mobile ? 112 : 144))
  for (const card of cards) {
    const copy = card.querySelector('.service-copy')
    const copyHeight = copy.scrollHeight
    card.toggleAttribute('data-pinned', motion && innerHeight >= 600 && cardHeight > copyHeight + (mobile ? 282 : 64))
  }
  const studioHeight = Math.min(mobile ? 620 : 820, Math.max(420, innerHeight - 136))
  const studioCopy = studioScenes.map(scene => sceneCopyHeight(scene, 112))
  studio?.toggleAttribute('data-pinned', motion && innerHeight >= 600 && Math.max(...studioCopy) < studioHeight)
  const treatmentCopy = treatmentScenes.map(scene => sceneCopyHeight(scene, 150))
  treatment?.toggleAttribute('data-pinned', motion && innerHeight >= 620 && Math.max(...treatmentCopy) < innerHeight - 104)
  protection?.toggleAttribute('data-pinned', motion && innerHeight >= 700 && protection.clientWidth >= 760)
  if (!studio?.hasAttribute('data-pinned')) {
    for (const scene of studioScenes) scene.querySelector('.scene-copy').removeAttribute('aria-hidden')
  }
  if (!protection?.hasAttribute('data-pinned')) {
    for (const layer of layers) layer.removeAttribute('aria-hidden')
  }
}

function sceneCopyHeight(scene, clearance) {
  const copy = scene.querySelector('.scene-copy')
  const { paddingTop, paddingBottom } = getComputedStyle(copy)
  const padding = (parseFloat(paddingTop) || 0) + (parseFloat(paddingBottom) || 0)
  return copy.scrollHeight + Math.max(0, clearance - padding)
}

function updateScroll() {
  frame = 0
  if (reducedMotion.matches || document.hidden) return

  if (comparison) {
    const board = comparison.firstElementChild
    const trackRect = comparison.getBoundingClientRect()
    const top = parseFloat(getComputedStyle(board).top) || 0
    const distance = Math.max(1, trackRect.height - board.offsetHeight)
    const progress = step((top - trackRect.top) / distance, .12, .88)
    board.style.setProperty('--compare-mask', `${100 - progress * 100}%`)
    board.style.setProperty('--compare-edge', Number(progress > 0 && progress < 1))
  }

  updateCards()
  updateStudio()
  updateTreatment()
  updateProtection()
}

function scheduleScroll() {
  if (!frame) frame = requestAnimationFrame(updateScroll)
}

function updateMotion() {
  document.documentElement.classList.toggle('enhanced-motion', !reducedMotion.matches)
  updateLayout()
  scheduleScroll()
}

const heroMedia = document.querySelector('.hero-media')
if (heroMedia) {
  const image = heroMedia.querySelector('img')
  const animation = heroMedia.querySelector('source')
  const usePoster = () => {
    if (image.currentSrc.endsWith(animation.getAttribute('srcset'))) animation.remove()
  }
  image.addEventListener('error', usePoster)
  if (image.complete && !image.naturalWidth) usePoster()
}

const scrollHeadings = [...document.querySelectorAll('[data-scroll-heading]')]
const rollingLabel = document.querySelector('.hero-action-label')
if ((scrollHeadings.length || rollingLabel) && 'IntersectionObserver' in window) {
  let labelInView = false
  const updateLabel = () => rollingLabel?.toggleAttribute('data-rolling', labelInView && !document.hidden)
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const inView = entry.isIntersecting && entry.intersectionRatio >= .2
      if (entry.target === rollingLabel) {
        labelInView = inView
        updateLabel()
      } else if (inView) {
        entry.target.setAttribute('data-revealed', '')
        observer.unobserve(entry.target)
      }
    }
  }, { threshold: .2 })
  for (const heading of scrollHeadings) {
    heading.setAttribute('data-reveal-ready', '')
    observer.observe(heading)
  }
  if (rollingLabel) {
    rollingLabel.setAttribute('data-roll-ready', '')
    observer.observe(rollingLabel)
    document.addEventListener('visibilitychange', updateLabel)
  }
}

addEventListener('scroll', scheduleScroll, { passive: true })
addEventListener('resize', () => { updateLayout(); scheduleScroll() }, { passive: true })
document.addEventListener('visibilitychange', scheduleScroll)
document.fonts?.ready.then(() => { updateLayout(); scheduleScroll() })
reducedMotion.addEventListener('change', updateMotion)
updateMotion()

function playIntro(intro) {
  const exit = intro.getAnimations?.()[0]
  if (!exit || location.hash || scrollY > 0 || performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
    intro.remove()
    return
  }

  const events = new AbortController()
  const dismiss = () => {
    events.abort()
    intro.remove()
  }
  for (const type of ['pointerdown', 'keydown', 'scroll']) {
    addEventListener(type, dismiss, { passive: true, signal: events.signal })
  }
  exit.finished.then(dismiss, dismiss)
  intro.setAttribute('data-loading', '')
  intro.addEventListener('animationstart', event => {
    if (event.target === intro) intro.removeAttribute('data-loading')
  })

  // CSS caps the wait even if a resource stalls. Keep the first sweep intact.
  const sweep = intro.querySelector('svg').getAnimations()[0]
  const image = heroMedia.querySelector('img')
  Promise.allSettled([sweep?.finished, document.fonts?.ready, image.decode?.()]).then(() => {
    if (intro.isConnected && exit.currentTime < exit.effect.getTiming().delay) {
      exit.effect.updateTiming({ delay: exit.currentTime })
    }
  })
}

const intro = document.querySelector('.intro')
if (intro) playIntro(intro)

const menu = document.querySelector('.mobile-nav')
menu?.addEventListener('click', (event) => {
  if (event.target.closest('a')) menu.open = false
})
document.addEventListener('click', (event) => {
  if (menu?.open && !menu.contains(event.target)) menu.open = false
})
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  const expanded = event.target.closest('details[open]') ?? (menu?.open ? menu : null)
  if (!expanded) return
  expanded.querySelector('summary').focus()
  expanded.open = false
})

for (const question of document.querySelectorAll('.questions details')) {
  let openedOnHover = false
  question.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || question.open) return
    openedOnHover = true
    question.open = true
  })
  question.addEventListener('pointerleave', () => {
    if (openedOnHover && !question.contains(document.activeElement)) question.open = false
    openedOnHover = false
  })
  question.querySelector('summary').addEventListener('focus', (event) => {
    if (event.target.matches(':focus-visible')) question.open = true
  })
  question.querySelector('summary').addEventListener('click', (event) => {
    if (!openedOnHover || !question.open || event.detail === 0) return
    openedOnHover = false
    event.preventDefault()
  })
}

const form = document.querySelector('.enquiry')
if (form) {
  const status = form.querySelector('.form-status')
  const submit = form.querySelector('button')
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (submit.disabled) return
    submit.disabled = true
    status.removeAttribute('data-error')
    status.textContent = 'Отправляем заявку…'
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
      })
      const result = await response.json()
      status.textContent = result.message
      if (response.ok) form.reset()
      else status.setAttribute('data-error', '')
    } catch {
      status.setAttribute('data-error', '')
      status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз или свяжитесь со студией по телефону.'
    } finally {
      submit.disabled = false
    }
  })
}
