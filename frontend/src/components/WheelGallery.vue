<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { useTheme } from '@/stores/theme'
import { LAB_GROUPS } from '@/visualization/catalog'
import AppIcon from './AppIcon.vue'

const theme = useTheme()
const railRef = ref(null)
const progressRef = ref(null)

const labs = LAB_GROUPS.flatMap((group) =>
  group.labs.map((lab) => ({
    ...lab,
    groupTitle: group.title,
  })),
)

function updateProgress() {
  const rail = railRef.value
  if (!rail || !progressRef.value) return
  const max = rail.scrollWidth - rail.clientWidth
  const progress = max > 0 ? rail.scrollLeft / max : 0
  progressRef.value.style.transform = `scaleX(${Math.max(0.08, progress)})`
}

function scrollRail(direction) {
  const rail = railRef.value
  if (!rail) return
  const card = rail.querySelector('.wheel-gallery__card')
  const distance = card ? card.getBoundingClientRect().width + 18 : 380
  rail.scrollBy({
    left: distance * direction,
    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth',
  })
}

function onWheel(event) {
  const rail = railRef.value
  if (!rail || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return

  const max = rail.scrollWidth - rail.clientWidth
  const atStart = rail.scrollLeft <= 0
  const atEnd = rail.scrollLeft >= max - 1
  if ((event.deltaY < 0 && atStart) || (event.deltaY > 0 && atEnd)) return

  event.preventDefault()
  rail.scrollBy({ left: event.deltaY * 1.15, behavior: 'auto' })
}

onMounted(() => {
  const rail = railRef.value
  rail?.addEventListener('wheel', onWheel, { passive: false })
  rail?.addEventListener('scroll', updateProgress, { passive: true })
  updateProgress()
})

onBeforeUnmount(() => {
  const rail = railRef.value
  rail?.removeEventListener('wheel', onWheel)
  rail?.removeEventListener('scroll', updateProgress)
})
</script>

<template>
  <section class="wheel-gallery glass-panel" aria-labelledby="wheel-gallery-title">
    <header class="wheel-gallery__head">
      <h2 id="wheel-gallery-title">实验索引</h2>
      <div class="wheel-gallery__controls">
        <button type="button" aria-label="上一个实验" @click="scrollRail(-1)">
          <AppIcon name="chevronLeft" :size="18" />
        </button>
        <button type="button" aria-label="下一个实验" @click="scrollRail(1)">
          <AppIcon name="chevronRight" :size="18" />
        </button>
      </div>
    </header>

    <div ref="railRef" class="wheel-gallery__rail no-scrollbar">
      <RouterLink
        v-for="lab in labs"
        :key="lab.id"
        class="wheel-gallery__card"
        :to="{ name: 'visualization-lab', params: { lab: lab.id } }"
      >
        <img
          :src="theme.mode === 'dark' ? lab.imageDark : lab.image"
          :alt="lab.imageAlt"
          loading="lazy"
        />
        <span class="wheel-gallery__shade"></span>
        <span class="wheel-gallery__open">
          <AppIcon name="arrowRight" :size="18" />
        </span>
        <span class="wheel-gallery__copy">
          <span>{{ lab.groupTitle }}</span>
          <strong>{{ lab.title }}</strong>
        </span>
      </RouterLink>
    </div>

    <div class="wheel-gallery__progress" aria-hidden="true">
      <span ref="progressRef"></span>
    </div>
  </section>
</template>

<style scoped>
.wheel-gallery {
  margin-top: 28px;
  padding: clamp(22px, 4vw, 42px);
  overflow: hidden;
  border-radius: var(--radius-xl);
}

.wheel-gallery__head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
}

.wheel-gallery__head h2 {
  font-family: var(--font-display);
  font-size: clamp(34px, 4.5vw, 56px);
  font-weight: 500;
  line-height: 0.95;
  letter-spacing: -0.05em;
}

.wheel-gallery__controls {
  display: flex;
  gap: 8px;
}

.wheel-gallery__controls button {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-2);
  cursor: pointer;
  transition:
    color 180ms var(--ease-out),
    border-color 180ms var(--ease-out),
    transform 160ms var(--ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .wheel-gallery__controls button:hover {
    border-color: rgb(var(--brand-primary-rgb) / 0.4);
    color: var(--color-primary);
    transform: translateY(-1px);
  }
}

.wheel-gallery__rail {
  display: flex;
  gap: 18px;
  overflow-x: auto;
  overscroll-behavior-inline: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}

.wheel-gallery__card {
  position: relative;
  flex: 0 0 min(70vw, 520px);
  aspect-ratio: 16 / 9.2;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 28px;
  background: var(--bg-hover);
  box-shadow: var(--shadow-card);
  color: #f5fcfa;
  scroll-snap-align: start;
}

.wheel-gallery__card img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  transition: transform 600ms var(--ease-out);
}

.wheel-gallery__shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(180deg, transparent 34%, rgb(4 18 20 / 0.82)),
    linear-gradient(90deg, rgb(4 18 20 / 0.18), transparent 45%);
}

.wheel-gallery__open {
  position: absolute;
  top: 18px;
  right: 18px;
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 0.34);
  border-radius: 50%;
  background: rgb(5 20 22 / 0.52);
  color: #f5fcfa;
}

.wheel-gallery__copy {
  position: absolute;
  right: 24px;
  bottom: 22px;
  left: 24px;
  display: grid;
  gap: 7px;
}

.wheel-gallery__copy > span {
  color: rgb(238 255 251 / 0.72);
  font-size: 12px;
}

.wheel-gallery__copy strong {
  font-family: var(--font-display);
  font-size: clamp(28px, 3.5vw, 46px);
  font-weight: 500;
  line-height: 1.04;
  letter-spacing: -0.045em;
}

@media (hover: hover) and (pointer: fine) {
  .wheel-gallery__card:hover img {
    transform: scale(1.025);
  }
}

.wheel-gallery__progress {
  height: 2px;
  margin-top: 20px;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--border);
}

.wheel-gallery__progress span {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background: var(--color-primary);
  transform: scaleX(0.08);
  transform-origin: left;
}

@media (max-width: 680px) {
  .wheel-gallery {
    padding: 20px 16px;
    border-radius: 28px;
  }

  .wheel-gallery__head h2 {
    font-size: 34px;
  }

  .wheel-gallery__card {
    flex-basis: 86vw;
    border-radius: 22px;
  }

  .wheel-gallery__copy {
    right: 18px;
    bottom: 18px;
    left: 18px;
  }

  .wheel-gallery__copy strong {
    font-size: 28px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .wheel-gallery__card img {
    transition: none;
  }

  .wheel-gallery__card:hover img {
    transform: none;
  }
}
</style>
