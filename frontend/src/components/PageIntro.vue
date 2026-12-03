<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

import AppIcon from './AppIcon.vue'

const STORAGE_KEY = 'geohub-intro-seen'
const visible = ref(true)
let timer = null

function releasePage() {
  document.documentElement.classList.remove('site-intro-active')
}

function finish() {
  if (!visible.value) return
  visible.value = false
  try {
    sessionStorage.setItem(STORAGE_KEY, '1')
  } catch {
    /* 隐私模式下仅在本次加载展示 */
  }
  releasePage()
}

onMounted(() => {
  let seen = false
  try {
    seen = sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    /* 无法读取 storage 时按首次访问处理 */
  }

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (seen) {
    visible.value = false
    return
  }

  document.documentElement.classList.add('site-intro-active')
  timer = window.setTimeout(finish, reduced ? 180 : 1050)
})

onBeforeUnmount(() => {
  if (timer) window.clearTimeout(timer)
  releasePage()
})
</script>

<template>
  <Transition name="intro-curtain">
    <div
      v-if="visible"
      class="page-intro"
      role="status"
      aria-label="泉盒子的 GeoHub"
      @click="finish"
    >
      <div class="page-intro__field" aria-hidden="true">
        <span class="page-intro__ring page-intro__ring--outer"></span>
        <span class="page-intro__ring page-intro__ring--inner"></span>
        <span class="page-intro__axis page-intro__axis--x"></span>
        <span class="page-intro__axis page-intro__axis--y"></span>
      </div>
      <span class="page-intro__mark">
        <AppIcon name="contour" :size="44" :stroke-width="1.25" />
      </span>
      <span class="page-intro__progress" aria-hidden="true"></span>
    </div>
  </Transition>
</template>

<style scoped>
.page-intro {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: grid;
  place-items: center;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 48%, rgb(var(--brand-primary-rgb) / 0.24), transparent 24rem),
    radial-gradient(circle at 18% 12%, rgb(var(--brand-secondary-rgb) / 0.14), transparent 30rem),
    var(--bg-page);
  cursor: pointer;
}

.page-intro::after {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0.05;
  background-image:
    linear-gradient(rgb(var(--brand-primary-rgb) / 0.38) 1px, transparent 1px),
    linear-gradient(90deg, rgb(var(--brand-primary-rgb) / 0.38) 1px, transparent 1px);
  background-size: 72px 72px;
  mask-image: radial-gradient(circle at center, black, transparent 68%);
}

.page-intro__field {
  position: absolute;
  width: min(70vw, 720px);
  aspect-ratio: 1;
  pointer-events: none;
}

.page-intro__ring {
  position: absolute;
  inset: 50%;
  border: 1px solid rgb(var(--brand-primary-rgb) / 0.25);
  border-radius: 50%;
  transform: translate(-50%, -50%);
}

.page-intro__ring--outer {
  width: 100%;
  height: 100%;
  animation: intro-ring 900ms var(--ease-out) both;
}

.page-intro__ring--inner {
  width: 46%;
  height: 46%;
  border-style: dashed;
  animation: intro-ring 700ms var(--ease-out) 80ms both;
}

.page-intro__axis {
  position: absolute;
  background: linear-gradient(90deg, transparent, rgb(var(--brand-primary-rgb) / 0.3), transparent);
}

.page-intro__axis--x {
  top: 50%;
  right: -22%;
  left: -22%;
  height: 1px;
}

.page-intro__axis--y {
  top: -22%;
  bottom: -22%;
  left: 50%;
  width: 1px;
  background: linear-gradient(transparent, rgb(var(--brand-primary-rgb) / 0.3), transparent);
}

.page-intro__mark {
  position: relative;
  z-index: 1;
  display: grid;
  width: 88px;
  height: 88px;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 0.26);
  border-radius: 28px;
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.2), transparent 44%),
    var(--color-primary);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.34),
    0 34px 90px -40px var(--color-primary-glow);
  color: var(--on-primary);
  animation: intro-mark 720ms var(--ease-out) both;
}

.page-intro__progress {
  position: absolute;
  bottom: 12vh;
  left: 50%;
  width: min(180px, 34vw);
  height: 2px;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: rgb(var(--brand-primary-rgb) / 0.14);
  transform: translateX(-50%);
}

.page-intro__progress::after {
  content: '';
  display: block;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background: var(--color-primary);
  transform: scaleX(0);
  transform-origin: left;
  animation: intro-progress 900ms var(--ease-in-out) 80ms both;
}

.intro-curtain-leave-active {
  transition:
    clip-path 520ms var(--ease-in-out),
    opacity 320ms var(--ease-out);
}

.intro-curtain-leave-to {
  clip-path: inset(0 0 100% 0);
  opacity: 0.84;
}

@keyframes intro-mark {
  from {
    opacity: 0;
    transform: translateY(16px) scale(0.94);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes intro-ring {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.9);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
}

@keyframes intro-progress {
  to {
    transform: scaleX(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .page-intro__mark,
  .page-intro__ring,
  .page-intro__progress::after {
    animation: none;
  }

  .page-intro__progress::after {
    transform: scaleX(1);
  }

  .intro-curtain-leave-active {
    transition: opacity 120ms linear;
  }

  .intro-curtain-leave-to {
    clip-path: none;
    opacity: 0;
  }
}
</style>
