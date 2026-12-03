<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterView, useRoute } from 'vue-router'

import { api } from '@/api'
import AppFooter from '@/components/AppFooter.vue'
import AppHeader from '@/components/AppHeader.vue'
import ConnectionBanner from '@/components/ConnectionBanner.vue'
import LoginPrompt from '@/components/LoginPrompt.vue'
import PageIntro from '@/components/PageIntro.vue'
import ToastHost from '@/components/ToastHost.vue'
import { loadCurrentUser } from '@/stores/auth'

const route = useRoute()
const immersive = computed(() => Boolean(route.meta.immersive))
const atmosphereRef = ref(null)
let parallaxFrame = 0

// 等高线横线位置（配合曲线路径，营造低干扰的地理质感）
const contourRows = Array.from({ length: 14 }, (_, index) => 24 + index * 30)

function updateParallax() {
  parallaxFrame = 0
  if (!atmosphereRef.value) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const offset = Math.min(72, window.scrollY * 0.06)
  atmosphereRef.value.style.transform = `translate3d(0, ${offset}px, 0)`
}

function queueParallax() {
  if (parallaxFrame) return
  parallaxFrame = window.requestAnimationFrame(updateParallax)
}

onMounted(async () => {
  window.addEventListener('scroll', queueParallax, { passive: true })
  queueParallax()
  // 先确保拿到 csrftoken cookie，之后登录/评论等写请求才能带上正确 token
  try {
    await api.ensureCsrf()
  } catch {
    /* 拿不到 cookie 不影响浏览，只有写操作会失败 */
  }
  loadCurrentUser()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', queueParallax)
  if (parallaxFrame) window.cancelAnimationFrame(parallaxFrame)
})
</script>

<template>
  <div class="app-shell" :class="{ 'app-shell--immersive': immersive }">
    <PageIntro v-if="!immersive" />

    <!-- 液态玻璃需要背后有可折射的色场；等高线继续承担地理识别。 -->
    <div v-if="!immersive" ref="atmosphereRef" class="site-atmosphere" aria-hidden="true">
      <span class="site-atmosphere__blob site-atmosphere__blob--teal"></span>
      <span class="site-atmosphere__blob site-atmosphere__blob--coral"></span>
      <span class="site-atmosphere__blob site-atmosphere__blob--gold"></span>
      <span class="site-atmosphere__grid"></span>
      <div class="contour">
        <svg viewBox="0 0 420 460" preserveAspectRatio="none">
          <g fill="none" stroke="currentColor" stroke-width="1">
            <path
              v-for="y in contourRows"
              :key="y"
              :d="`M-20 ${y} C 60 ${y - 42} 130 ${y + 42} 210 ${y - 36} S 360 ${y + 40} 440 ${y - 28}`"
            />
            <path d="M110 168c28-22 74-20 96 6 20 24 10 56-22 68-34 13-76 6-94-18-16-22-6-42 20-56z" />
            <path d="M140 186c20-14 50-12 64 6 12 16 6 36-14 44-22 8-48 4-60-12-10-14-4-28 10-38z" />
          </g>
        </svg>
      </div>
    </div>

    <AppHeader v-if="!immersive" />

    <main class="app-main" :class="{ 'app-main--immersive': immersive }">
      <!-- 后端连不上时的全局提示（任一请求成功会自动消失） -->
      <ConnectionBanner v-if="!immersive" />
      <RouterView v-slot="{ Component }">
        <Transition name="fade" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>

    <AppFooter v-if="!immersive" class="app-footer" />
    <ToastHost v-if="!immersive" />
    <!-- 进站登录引导：游客首次访问时弹出，可关闭，不影响浏览 -->
    <LoginPrompt v-if="!immersive" />
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  isolation: isolate;
}

.app-shell::before {
  content: '';
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  opacity: 0.035;
  mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>");
}

.site-atmosphere {
  position: fixed;
  top: -6rem;
  right: 0;
  bottom: -6rem;
  left: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  will-change: transform;
}

.site-atmosphere__blob {
  position: absolute;
  display: block;
  border-radius: 50%;
  filter: blur(86px);
  will-change: transform;
}

.site-atmosphere__blob--teal {
  top: -18vw;
  right: -8vw;
  width: 54vw;
  height: 54vw;
  background: radial-gradient(circle, rgb(var(--brand-primary-rgb) / 0.28), transparent 68%);
  animation: atmosphere-drift-a 24s var(--ease) infinite alternate;
}

.site-atmosphere__blob--coral {
  top: 34vh;
  left: -18vw;
  width: 46vw;
  height: 46vw;
  background: radial-gradient(circle, rgb(var(--brand-secondary-rgb) / 0.18), transparent 70%);
  animation: atmosphere-drift-b 31s var(--ease) infinite alternate;
}

.site-atmosphere__blob--gold {
  right: 8vw;
  bottom: -22vw;
  width: 40vw;
  height: 40vw;
  background: radial-gradient(circle, rgb(var(--brand-accent-rgb) / 0.16), transparent 72%);
  animation: atmosphere-drift-c 37s var(--ease) infinite alternate;
}

.site-atmosphere__grid {
  position: absolute;
  inset: 0;
  opacity: 0.14;
  background-image:
    linear-gradient(rgb(var(--brand-primary-rgb) / 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgb(var(--brand-primary-rgb) / 0.08) 1px, transparent 1px);
  background-size: 80px 80px;
  mask-image: linear-gradient(to bottom, black, transparent 72%);
}

.contour {
  position: absolute;
  inset: 0;
  pointer-events: none;
  color: var(--contour-color);
  opacity: var(--contour-opacity);
  transition: opacity var(--dur-theme) var(--ease), color var(--dur-theme) var(--ease);
}

.contour svg {
  width: 100%;
  height: 100%;
}

.app-main {
  position: relative;
  z-index: 1;
  flex: 1;
  padding-top: var(--nav-height);
}

.app-footer {
  position: relative;
  z-index: 1;
}

.app-main--immersive {
  padding-top: 0;
}

.app-shell--immersive {
  min-height: 100vh;
}

@keyframes atmosphere-drift-a {
  to {
    transform: translate(-9vw, 7vh) scale(1.16);
  }
}

@keyframes atmosphere-drift-b {
  to {
    transform: translate(12vw, -8vh) scale(0.88);
  }
}

@keyframes atmosphere-drift-c {
  to {
    transform: translate(-8vw, -10vh) scale(1.2);
  }
}

@media (max-width: 760px) {
  .site-atmosphere__grid {
    background-size: 56px 56px;
  }

  .site-atmosphere__blob {
    width: 86vw;
    height: 86vw;
    filter: blur(72px);
  }
}
</style>
