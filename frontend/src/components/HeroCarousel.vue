<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import AppIcon from './AppIcon.vue'

/**
 * 首页主视觉。
 *
 * 三张卡片分别对应资料分享、论坛和可视化实验室。背景色场会跟随指针，
 * 穿过前景玻璃；轮播仍保留键盘、触摸与自动播放，并遵循减少动效偏好。
 */
const SLIDES = [
  {
    key: 'materials',
    eyebrow: '资料分享',
    title: '浏览和检索地理学习资料',
    titleLines: ['浏览和检索', '地理学习资料'],
    cta: '进入资料分享',
    to: { name: 'materials' },
    metric: '05',
    metricLabel: '资料分类',
    metricIcon: 'folder',
  },
  {
    key: 'forum',
    eyebrow: '论坛',
    title: '在地理学习板块中交流问题',
    titleLines: ['在地理学习板块', '中交流问题'],
    cta: '进入论坛',
    to: { name: 'forum' },
    metric: '06',
    metricLabel: '讨论板块',
    metricIcon: 'comment',
  },
  {
    key: 'lab',
    eyebrow: '可视化实验室',
    title: '用交互模型观察地理过程',
    titleLines: ['用交互模型', '观察地理过程'],
    cta: '进入可视化实验室',
    to: { name: 'visualization' },
    metric: '04',
    metricLabel: '交互实验',
    metricIcon: 'layers',
  },
]

const index = ref(0)
const paused = ref(false)
const auraRef = ref(null)
const total = SLIDES.length

let timer = null
let swipeStartX = null
let auraFrame = 0
let pendingAura = null
const reducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function go(target) {
  index.value = (target + total) % total
}

function next() {
  go(index.value + 1)
}

function prev() {
  go(index.value - 1)
}

function startTimer() {
  stopTimer()
  if (reducedMotion || paused.value) return
  timer = window.setInterval(() => {
    if (!document.hidden) next()
  }, 6500)
}

function stopTimer() {
  if (timer) window.clearInterval(timer)
  timer = null
}

function onVisibility() {
  if (document.hidden) stopTimer()
  else startTimer()
}

function onPointerDown(event) {
  swipeStartX = event.clientX
}

function onPointerMove(event) {
  if (event.pointerType === 'touch') return
  const rect = event.currentTarget.getBoundingClientRect()
  pendingAura = {
    x: Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)),
    y: Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100)),
    width: rect.width,
    height: rect.height,
  }
  if (auraFrame) return
  auraFrame = window.requestAnimationFrame(() => {
    auraFrame = 0
    if (!auraRef.value || !pendingAura) return
    const x = pendingAura.x * 0.01 * pendingAura.width - pendingAura.width * 0.5
    const y = pendingAura.y * 0.01 * pendingAura.height - pendingAura.height * 0.5
    auraRef.value.style.transform = `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0)`
  })
}

function onPointerUp(event) {
  if (swipeStartX === null) return
  const delta = event.clientX - swipeStartX
  swipeStartX = null
  if (Math.abs(delta) < 40) return
  delta < 0 ? next() : prev()
}

onMounted(() => {
  startTimer()
  document.addEventListener('visibilitychange', onVisibility)
})

onBeforeUnmount(() => {
  stopTimer()
  if (auraFrame) window.cancelAnimationFrame(auraFrame)
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<template>
  <section
    class="hero"
    role="region"
    aria-roledescription="carousel"
    aria-label="泉盒子的GeoHub主要板块"
    @mouseenter="paused = true; stopTimer()"
    @mouseleave="paused = false; startTimer()"
    @focusin="paused = true; stopTimer()"
    @focusout="paused = false; startTimer()"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
  >
    <span class="hero__aurora" aria-hidden="true">
      <span ref="auraRef" class="hero__aura-point"></span>
    </span>
    <span class="hero__scanline" aria-hidden="true"></span>

    <div class="hero__meta" aria-hidden="true">
      <span><AppIcon name="contour" :size="15" /></span>
      <span class="hero__status"><i></i><AppIcon name="globe" :size="15" /></span>
    </div>

    <div class="hero__track" :style="{ transform: `translateX(-${index * 100}%)` }">
      <article
        v-for="(slide, i) in SLIDES"
        :key="slide.key"
        class="hero__slide"
        :class="`hero__slide--${slide.key}`"
        :aria-hidden="i === index ? 'false' : 'true'"
        :inert="i !== index"
        role="group"
        aria-roledescription="slide"
        :aria-label="`第 ${i + 1} 张，共 ${total} 张：${slide.title}`"
      >
        <div class="hero__copy">
          <div class="hero__kicker-row">
            <span class="hero__eyebrow">{{ slide.eyebrow }}</span>
          </div>

          <h2 class="hero__title">
            <span
              v-for="(line, lineIndex) in slide.titleLines"
              :key="line"
              class="hero__title-line"
              :class="{ 'hero__title-line--accent': lineIndex === 1 }"
            >
              {{ line }}
            </span>
          </h2>

          <div class="hero__actions">
            <RouterLink class="btn btn--primary hero__cta" :to="slide.to">
              {{ slide.cta }}
              <AppIcon name="arrowRight" :size="16" />
            </RouterLink>
            <span class="hero__metric" :aria-label="`${slide.metric} ${slide.metricLabel}`">
              <AppIcon :name="slide.metricIcon" :size="18" />
              <strong class="num">{{ slide.metric }}</strong>
            </span>
          </div>
        </div>

        <div class="hero__visual">
          <span class="hero__orbit hero__orbit--outer" aria-hidden="true"></span>
          <span class="hero__orbit hero__orbit--inner" aria-hidden="true"></span>
          <span class="hero__crosshair" aria-hidden="true"></span>

          <div class="hero__art" aria-hidden="true">
            <svg v-if="slide.key === 'materials'" viewBox="0 0 320 220" fill="none">
              <rect x="72" y="38" width="166" height="142" rx="10" fill="rgb(var(--brand-primary-rgb) / 0.1)" />
              <rect x="56" y="50" width="166" height="142" rx="10" fill="var(--bg-card)" stroke="var(--color-secondary)" opacity="0.7" />
              <rect x="40" y="62" width="166" height="142" rx="10" fill="var(--bg-card)" stroke="var(--color-primary)" stroke-width="1.5" />
              <path d="M62 86h58M62 101h96M62 116h80" stroke="var(--color-primary)" stroke-width="2" stroke-linecap="round" opacity="0.55" />
              <path d="M62 148c18-22 37 17 55-6s39 13 60-8" stroke="var(--color-secondary)" stroke-width="1.5" stroke-linecap="round" />
              <ellipse cx="108" cy="148" rx="24" ry="9" stroke="var(--color-secondary)" stroke-width="1" opacity="0.55" />
              <ellipse cx="160" cy="148" rx="18" ry="7" stroke="var(--color-secondary)" stroke-width="1" opacity="0.55" />
              <circle cx="254" cy="58" r="24" fill="var(--color-accent-soft)" stroke="var(--color-accent)" />
              <path d="M254 44v28M240 58h28" stroke="var(--color-accent)" stroke-width="1.5" />
            </svg>

            <svg v-else-if="slide.key === 'forum'" viewBox="0 0 320 220" fill="none">
              <path d="M86 78 158 118M170 118l62-48M170 132l58 42" stroke="var(--color-secondary)" stroke-width="1.5" opacity="0.45" />
              <rect x="24" y="52" width="92" height="54" rx="12" fill="var(--bg-card)" stroke="var(--color-primary)" stroke-width="1.4" />
              <path d="M48 116l9 15v-15" fill="var(--bg-card)" stroke="var(--color-primary)" stroke-width="1.4" />
              <path d="M45 72h49M45 86h34" stroke="var(--color-primary)" stroke-width="2" stroke-linecap="round" opacity="0.55" />
              <rect x="128" y="98" width="92" height="54" rx="12" fill="var(--bg-card)" stroke="var(--color-accent)" stroke-width="1.5" />
              <path d="M198 152l-7 15 19-15" fill="var(--bg-card)" stroke="var(--color-accent)" stroke-width="1.5" />
              <path d="M150 118h48M150 132h32" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round" opacity="0.7" />
              <rect x="218" y="34" width="78" height="46" rx="11" fill="var(--bg-card)" stroke="var(--color-secondary)" stroke-width="1.3" />
              <path d="M236 52h42M236 65h28" stroke="var(--color-secondary)" stroke-width="1.8" stroke-linecap="round" opacity="0.6" />
              <circle cx="106" cy="173" r="5" fill="var(--color-primary)" opacity="0.55" />
              <circle cx="126" cy="181" r="4" fill="var(--color-secondary)" opacity="0.45" />
              <circle cx="144" cy="175" r="3" fill="var(--color-accent)" opacity="0.55" />
            </svg>

            <svg v-else viewBox="0 0 320 220" fill="none">
              <g stroke="var(--color-secondary)" stroke-width="1" opacity="0.25">
                <path d="M28 38H292M28 76H292M28 114H292M28 152H292M28 190H292" />
                <path d="M48 24V198M98 24V198M148 24V198M198 24V198M248 24V198M298 24V198" />
              </g>
              <circle cx="148" cy="112" r="58" stroke="var(--color-primary)" stroke-width="1.8" />
              <circle cx="148" cy="112" r="39" stroke="var(--color-primary)" stroke-width="1.2" opacity="0.65" />
              <circle cx="148" cy="112" r="19" stroke="var(--color-primary)" stroke-width="1.2" opacity="0.45" />
              <circle cx="148" cy="112" r="5" fill="var(--color-accent)" />
              <path d="M66 178l42-48 36 24 48-70 62 34" stroke="var(--color-accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
              <g fill="var(--bg-card)" stroke="var(--color-accent)" stroke-width="2">
                <circle cx="108" cy="130" r="6" />
                <circle cx="144" cy="154" r="6" />
                <circle cx="192" cy="84" r="6" />
                <circle cx="254" cy="118" r="6" />
              </g>
              <path d="M222 166v32M208 198h28" stroke="var(--color-secondary)" stroke-width="1.6" />
              <path d="M222 166v-8M214 174h-8M238 174h8M222 190v8" stroke="var(--color-secondary)" stroke-width="1.2" opacity="0.65" />
            </svg>

            <span class="hero__art-caption">
              <span class="hero__art-pulse"></span>
              <AppIcon name="contour" :size="13" />
            </span>
          </div>
        </div>
      </article>
    </div>

    <div class="hero__controls">
      <div class="hero__dots" role="tablist" aria-label="选择轮播内容">
        <button
          v-for="(slide, i) in SLIDES"
          :key="slide.key"
          class="hero__dot"
          :class="{ 'is-active': i === index }"
          type="button"
          role="tab"
          :aria-selected="i === index"
          :aria-label="slide.title"
          @click="go(i)"
        />
      </div>

      <span class="hero__counter num" aria-live="polite">
        {{ String(index + 1).padStart(2, '0') }}
        <i></i>
        {{ String(total).padStart(2, '0') }}
      </span>

      <div class="hero__arrows">
        <button class="hero__nav hero__nav--prev" type="button" aria-label="上一张" @click="prev">
          <AppIcon name="chevronLeft" :size="18" />
        </button>
        <button class="hero__nav hero__nav--next" type="button" aria-label="下一张" @click="next">
          <AppIcon name="chevronRight" :size="18" />
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  --slide-tone: var(--brand-primary-rgb);
  position: relative;
  isolation: isolate;
  min-height: 600px;
  margin-bottom: 84px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  background:
    linear-gradient(120deg, rgb(255 255 255 / 0.09), transparent 40%),
    color-mix(in srgb, var(--bg-card-solid) 48%, transparent);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.19),
    0 44px 100px -54px rgb(0 24 24 / 0.62);
  -webkit-backdrop-filter: blur(38px) saturate(190%);
  backdrop-filter: blur(38px) saturate(190%);
  touch-action: pan-y;
}

.hero::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, transparent 49.92%, var(--border) 50%, transparent 50.08%),
    linear-gradient(0deg, transparent 49.92%, var(--border) 50%, transparent 50.08%);
  opacity: 0.26;
}

.hero__aurora {
  position: absolute;
  inset: -30%;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 88% 4%, rgb(var(--brand-secondary-rgb) / 0.22), transparent 30%),
    radial-gradient(circle at 12% 90%, rgb(var(--brand-accent-rgb) / 0.18), transparent 32%);
}

.hero__aura-point {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 48%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle, rgb(var(--slide-tone) / 0.48), transparent 68%);
  filter: blur(18px);
  transform: translate(-50%, -50%) translate3d(28%, -34%, 0);
  will-change: transform;
}

.hero__scanline {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 18%;
  z-index: 1;
  width: 1px;
  pointer-events: none;
  background: linear-gradient(transparent, rgb(var(--brand-primary-rgb) / 0.42), transparent);
  opacity: 0.45;
}

.hero__meta {
  position: absolute;
  top: 22px;
  right: 28px;
  left: 28px;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: var(--text-3);
}

.hero__status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.hero__status i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--color-primary);
  box-shadow: 0 0 0 5px rgb(var(--brand-primary-rgb) / 0.11);
  animation: status-pulse 2.2s ease-in-out infinite;
}

.hero__track {
  position: relative;
  z-index: 2;
  display: flex;
  transition: transform 0.8s var(--ease);
}

.hero__slide {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(320px, 0.88fr);
  align-items: center;
  gap: clamp(28px, 4vw, 64px);
  flex: 0 0 100%;
  min-height: 600px;
  padding: 82px 58px 78px;
  overflow: hidden;
}

.hero__slide--materials {
  --slide-tone: var(--brand-primary-rgb);
}

.hero__slide--forum {
  --slide-tone: var(--brand-secondary-rgb);
}

.hero__slide--lab {
  --slide-tone: var(--brand-accent-rgb);
}

.hero__slide::before {
  content: '';
  position: absolute;
  top: 8%;
  right: -11%;
  width: min(52vw, 680px);
  aspect-ratio: 1;
  border: 1px solid rgb(var(--slide-tone) / 0.2);
  border-radius: 50%;
  box-shadow:
    0 0 0 76px rgb(var(--slide-tone) / 0.025),
    0 0 0 152px rgb(var(--slide-tone) / 0.018);
  pointer-events: none;
}

.hero__copy {
  position: relative;
  z-index: 2;
  max-width: 720px;
}

.hero__kicker-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 22px;
}

.hero__eyebrow {
  display: inline-flex;
  align-items: center;
  min-height: 30px;
  padding: 0 12px;
  border: 1px solid rgb(var(--slide-tone) / 0.25);
  border-radius: var(--radius-pill);
  background: rgb(var(--slide-tone) / 0.1);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.14);
  color: rgb(var(--slide-tone));
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.hero__title {
  max-width: 700px;
  font-family: var(--font-display);
  font-size: clamp(46px, 5.4vw, 82px);
  font-weight: 500;
  line-height: 0.99;
  letter-spacing: -0.055em;
  text-wrap: balance;
}

.hero__title-line {
  display: block;
}

.hero__title-line--accent {
  color: rgb(var(--slide-tone));
}

.hero__actions {
  display: flex;
  align-items: center;
  gap: 28px;
  margin-top: 34px;
}

.hero__cta {
  min-height: 48px;
  padding-inline: 22px;
}

.hero__metric {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--color-primary);
}

.hero__metric strong {
  color: var(--text-1);
  font-size: 40px;
  font-weight: 400;
  letter-spacing: -0.05em;
  line-height: 0.8;
}

.hero__visual {
  position: relative;
  z-index: 2;
  display: grid;
  min-height: 390px;
  place-items: center;
}

.hero__orbit {
  position: absolute;
  border: 1px solid rgb(var(--slide-tone) / 0.25);
  border-radius: 50%;
  pointer-events: none;
}

.hero__orbit--outer {
  width: min(34vw, 450px);
  aspect-ratio: 1;
  border-style: dashed;
  animation: orbit-spin 34s linear infinite;
}

.hero__orbit--inner {
  width: min(26vw, 340px);
  aspect-ratio: 1;
  box-shadow: inset 0 0 70px rgb(var(--slide-tone) / 0.06);
  animation: orbit-spin-reverse 24s linear infinite;
}

.hero__crosshair {
  position: absolute;
  width: 72%;
  height: 72%;
  background:
    linear-gradient(90deg, transparent 49.8%, rgb(var(--slide-tone) / 0.16) 50%, transparent 50.2%),
    linear-gradient(0deg, transparent 49.8%, rgb(var(--slide-tone) / 0.16) 50%, transparent 50.2%);
}

.hero__art {
  position: relative;
  display: grid;
  width: min(100%, 390px);
  min-height: 300px;
  place-items: center;
  padding: 28px 22px 46px;
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: 30px;
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.15), transparent 46%),
    color-mix(in srgb, var(--bg-card-solid) 66%, transparent);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.28),
    inset 0 -20px 50px var(--glass-shade),
    0 35px 70px -38px rgb(0 22 22 / 0.6);
  transform: rotate(-2.5deg);
  transition: transform 0.7s var(--ease), border-color 0.4s var(--ease);
}

.hero:hover .hero__art {
  transform: rotate(-0.8deg) translateY(-4px);
}

.hero__art svg {
  width: 100%;
  max-width: 320px;
  height: auto;
}

.hero__art-caption {
  position: absolute;
  bottom: 16px;
  left: 18px;
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--text-3);
}

.hero__art-pulse {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgb(var(--slide-tone));
  box-shadow: 0 0 0 5px rgb(var(--slide-tone) / 0.1);
}

.hero__controls {
  position: absolute;
  right: 28px;
  bottom: 22px;
  left: 28px;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 18px;
}

.hero__dots {
  display: flex;
  align-items: center;
  gap: 7px;
}

.hero__dot {
  width: 6px;
  height: 6px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--border-strong);
  cursor: pointer;
  transition: width var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease);
}

.hero__dot.is-active {
  width: 28px;
  background: var(--color-primary);
}

.hero__counter {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  color: var(--text-2);
  font-size: 10px;
  letter-spacing: 0.08em;
}

.hero__counter i {
  display: block;
  width: 34px;
  height: 1px;
  background: var(--border-strong);
}

.hero__arrows {
  display: flex;
  gap: 7px;
}

.hero__nav {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-2);
  cursor: pointer;
  transition: color var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease),
    border-color var(--dur-fast) var(--ease), transform var(--dur-fast) var(--ease);
}

.hero__nav:hover {
  border-color: rgb(var(--brand-primary-rgb) / 0.4);
  background: rgb(var(--brand-primary-rgb) / 0.1);
  color: var(--color-primary);
  transform: translateY(-1px);
}

@keyframes orbit-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes orbit-spin-reverse {
  to {
    transform: rotate(-360deg);
  }
}

@keyframes status-pulse {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}

@media (max-width: 1080px) {
  .hero__slide {
    grid-template-columns: minmax(0, 1fr) minmax(280px, 0.72fr);
    gap: 24px;
    padding-inline: 42px;
  }

  .hero__title {
    font-size: clamp(44px, 6vw, 68px);
  }

  .hero__visual {
    min-height: 340px;
  }
}

@media (max-width: 820px) {
  .hero {
    min-height: 0;
    margin-bottom: 64px;
  }

  .hero__slide {
    grid-template-columns: minmax(0, 1fr);
    min-height: 720px;
    padding: 76px 28px 88px;
  }

  .hero__slide::before {
    top: auto;
    right: -18%;
    bottom: -24%;
    width: 80vw;
  }

  .hero__copy {
    max-width: 680px;
  }

  .hero__title {
    font-size: clamp(42px, 8vw, 64px);
  }

  .hero__visual {
    min-height: 270px;
  }

  .hero__orbit--outer {
    width: 310px;
  }

  .hero__orbit--inner {
    width: 238px;
  }

  .hero__art {
    width: min(100%, 330px);
    min-height: 250px;
    padding: 20px 18px 40px;
  }

}

@media (max-width: 560px) {
  .hero {
    border-radius: 28px;
  }

  .hero::after {
    display: none;
  }

  .hero__meta {
    top: 18px;
    right: 18px;
    left: 18px;
    font-size: 8px;
  }

  .hero__slide {
    min-height: 690px;
    padding: 68px 20px 84px;
  }

  .hero__kicker-row {
    margin-bottom: 18px;
  }

  .hero__title {
    font-size: clamp(38px, 11.5vw, 52px);
    line-height: 1.04;
  }

  .hero__actions {
    align-items: flex-start;
    flex-direction: column;
    gap: 20px;
    margin-top: 26px;
  }

  .hero__metric strong {
    font-size: 34px;
  }

  .hero__visual {
    min-height: 230px;
  }

  .hero__art {
    width: min(100%, 290px);
    min-height: 216px;
  }

  .hero__orbit--outer {
    width: 260px;
  }

  .hero__orbit--inner {
    width: 200px;
  }

  .hero__controls {
    right: 16px;
    bottom: 17px;
    left: 16px;
    gap: 10px;
  }

  .hero__counter i {
    width: 18px;
  }

  .hero__nav {
    width: 36px;
    height: 36px;
  }
}
</style>
