const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const comparison = document.querySelector('.compare-track')
const scenes = [...document.querySelectorAll('.scene')]
const video = document.querySelector('.hero-media video')
const videoToggle = document.querySelector('.video-toggle')
const clamp = (value) => Math.min(1, Math.max(0, value))
let frame = 0
let nearVideo = false
let manualVideo = false
let pausedByVisitor = false

function updateScroll() {
  frame = 0
  if (reducedMotion.matches) return

  if (comparison) {
    const board = comparison.firstElementChild
    const trackRect = comparison.getBoundingClientRect()
    const top = parseFloat(getComputedStyle(board).top) || 0
    const distance = Math.max(1, trackRect.height - board.offsetHeight)
    if (trackRect.top < innerHeight && trackRect.bottom > 0) {
      const progress = clamp((top - trackRect.top) / distance)
      board.style.setProperty('--compare-mask', `${100 - progress * 100}%`)
    }
  }

  for (const scene of scenes) {
    const { top, bottom } = scene.getBoundingClientRect()
    if (top < innerHeight && bottom > 0) {
      const progress = clamp((innerHeight - top) / (innerHeight * .85))
      scene.style.setProperty('--scene-scale', (1 + (1 - progress) * .045).toFixed(3))
    }
  }
}

function scheduleScroll() {
  if (!frame) frame = requestAnimationFrame(updateScroll)
}

function syncVideo() {
  if (!video) return
  const allowed = manualVideo || !reducedMotion.matches
  if (nearVideo && allowed && !pausedByVisitor && !document.hidden) {
    if (video.paused) video.play().catch(() => {})
  } else {
    video.pause()
  }
}

function updateMotion() {
  document.documentElement.classList.toggle('enhanced-motion', !reducedMotion.matches)
  scheduleScroll()
  if (video && reducedMotion.matches && !manualVideo && video.currentTime > 0) {
    video.load()
  }
  syncVideo()
}

if (video && 'IntersectionObserver' in window) {
  videoToggle.hidden = false
  video.addEventListener('play', () => { videoToggle.textContent = 'Приостановить видео' })
  video.addEventListener('pause', () => { videoToggle.textContent = 'Воспроизвести видео' })
  videoToggle.addEventListener('click', () => {
    pausedByVisitor = !video.paused
    manualVideo = !pausedByVisitor
    syncVideo()
  })
  new IntersectionObserver(([entry]) => {
    nearVideo = entry.isIntersecting
    syncVideo()
  }, { threshold: .12 }).observe(video)
  document.addEventListener('visibilitychange', syncVideo)
}

addEventListener('scroll', scheduleScroll, { passive: true })
addEventListener('resize', scheduleScroll, { passive: true })
reducedMotion.addEventListener('change', updateMotion)
updateMotion()

const menu = document.querySelector('.mobile-nav')
menu?.addEventListener('click', (event) => {
  if (event.target.closest('a')) menu.open = false
})
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  const expanded = event.target.closest('details[open]') ?? (menu?.open ? menu : null)
  if (!expanded) return
  expanded.open = false
  expanded.querySelector('summary').focus()
})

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
