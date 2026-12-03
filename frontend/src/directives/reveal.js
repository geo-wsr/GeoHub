const reduceMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

let observer = null

function getObserver() {
  if (observer) return observer
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer?.unobserve(entry.target)
      })
    },
    { threshold: 0.08, rootMargin: '0px 0px -8% 0px' },
  )
  return observer
}

function normalizeOptions(value) {
  if (typeof value === 'number') return { delay: value }
  return value && typeof value === 'object' ? value : {}
}

/**
 * v-reveal：元素进入视口时播放一次。只改 transform / opacity / clip-path，
 * 支持 v-reveal="80" 或 v-reveal="{ delay: 80, variant: 'wipe' }"。
 */
export default {
  mounted(element, binding) {
    const { delay = 0, y = 18, variant = 'rise' } = normalizeOptions(binding.value)
    element.style.setProperty('--reveal-delay', `${delay}ms`)
    element.style.setProperty('--reveal-y', `${y}px`)
    element.classList.add('scroll-reveal')
    if (variant === 'wipe') element.classList.add('scroll-reveal--wipe')

    if (reduceMotion()) {
      element.classList.add('is-visible')
      return
    }

    getObserver().observe(element)
  },
  unmounted(element) {
    observer?.unobserve(element)
  },
}
