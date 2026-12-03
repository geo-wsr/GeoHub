<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'

import AppIcon from './AppIcon.vue'

const open = ref(false)
const triggerRef = ref(null)
const closeRef = ref(null)

const CAPABILITIES = [
  {
    key: 'library',
    icon: 'folder',
    title: '资料',
    text: '分类、标签与全文检索把课程材料组织成可持续维护的学习档案。',
  },
  {
    key: 'community',
    icon: 'comment',
    title: '讨论',
    text: '楼层回复、附件与站内通知让问题的上下文被完整保留下来。',
  },
  {
    key: 'atlas',
    icon: 'globe',
    title: '实验',
    text: '参数、地图与图表在同一次操作中联动，帮助学习者观察地理过程。',
  },
]

function lockPage() {
  document.documentElement.classList.add('overlay-open')
}

function unlockPage() {
  document.documentElement.classList.remove('overlay-open')
}

async function show() {
  open.value = true
  lockPage()
  await nextTick()
  closeRef.value?.focus()
}

function close() {
  open.value = false
  unlockPage()
  triggerRef.value?.focus()
}

function onKeydown(event) {
  if (event.key === 'Escape' && open.value) close()
}

window.addEventListener('keydown', onKeydown)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  unlockPage()
})
</script>

<template>
  <button
    ref="triggerRef"
    class="more-info-trigger"
    type="button"
    aria-label="展开 GeoHub 说明"
    aria-haspopup="dialog"
    :aria-expanded="open"
    @click="show"
  >
    <AppIcon name="info" :size="20" />
  </button>

  <Teleport to="body">
    <Transition name="mask-reveal">
      <div
        v-if="open"
        class="more-info-mask"
        role="dialog"
        aria-modal="true"
        aria-labelledby="more-info-title"
        @click="close"
      >
        <section class="more-info-panel" @click.stop>
          <button
            ref="closeRef"
            class="more-info-close"
            type="button"
            aria-label="关闭说明"
            @click="close"
          >
            <AppIcon name="close" :size="20" />
          </button>

          <header class="more-info-head">
            <span class="more-info-mark">
              <AppIcon name="contour" :size="34" />
            </span>
            <h2 id="more-info-title">GeoHub</h2>
          </header>

          <div class="more-info-grid">
            <article v-for="item in CAPABILITIES" :key="item.key">
              <span class="more-info-icon">
                <AppIcon :name="item.icon" :size="24" />
              </span>
              <h3>{{ item.title }}</h3>
              <p>{{ item.text }}</p>
            </article>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.more-info-trigger {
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
  .more-info-trigger:hover {
    border-color: rgb(var(--brand-primary-rgb) / 0.4);
    color: var(--color-primary);
    transform: translateY(-1px);
  }
}

.more-info-trigger:active {
  transform: scale(0.96);
}

.more-info-mask {
  position: fixed;
  inset: 0;
  z-index: 160;
  display: grid;
  padding: clamp(18px, 4vw, 54px);
  place-items: center;
  background: color-mix(in srgb, var(--bg-page-deep) 76%, transparent);
  -webkit-backdrop-filter: blur(22px) saturate(165%);
  backdrop-filter: blur(22px) saturate(165%);
}

.more-info-panel {
  position: relative;
  display: grid;
  width: min(1080px, 100%);
  max-height: min(780px, calc(100svh - 40px));
  padding: clamp(28px, 5vw, 70px);
  overflow: auto;
  border: 1px solid var(--border-strong);
  border-radius: 36px;
  background:
    radial-gradient(circle at 92% 8%, rgb(var(--brand-primary-rgb) / 0.16), transparent 30rem),
    var(--bg-nav-solid);
  box-shadow:
    inset 0 1px 0 var(--glass-highlight),
    0 44px 120px -48px rgb(0 22 22 / 0.58);
  transform-origin: center;
}

.more-info-close {
  position: absolute;
  top: 20px;
  right: 20px;
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  color: var(--text-2);
  cursor: pointer;
}

.more-info-head {
  display: flex;
  align-items: center;
  gap: 16px;
}

.more-info-mark {
  display: grid;
  width: 64px;
  height: 64px;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 0.24);
  border-radius: 20px;
  background: var(--color-primary);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.28);
  color: var(--on-primary);
}

.more-info-head h2 {
  font-family: var(--font-display);
  font-size: clamp(48px, 7vw, 88px);
  font-weight: 500;
  line-height: 0.9;
  letter-spacing: -0.06em;
}

.more-info-grid {
  display: grid;
  grid-template-columns: 1.15fr 0.95fr 0.9fr;
  gap: 0;
  margin-top: 64px;
  border-top: 1px solid var(--border);
}

.more-info-grid article {
  padding: 26px 28px 10px 0;
}

.more-info-grid article + article {
  padding-left: 28px;
  border-left: 1px solid var(--border);
}

.more-info-icon {
  display: grid;
  width: 48px;
  height: 48px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  color: var(--color-primary);
}

.more-info-grid h3 {
  margin-top: 28px;
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 500;
}

.more-info-grid p {
  margin-top: 14px;
  color: var(--text-2);
  line-height: 1.8;
}

.mask-reveal-enter-active,
.mask-reveal-leave-active {
  transition:
    opacity 240ms var(--ease-out),
    clip-path 420ms var(--ease-out);
}

.mask-reveal-enter-from,
.mask-reveal-leave-to {
  opacity: 0;
  clip-path: inset(12% 8% 12% 8% round 36px);
}

.mask-reveal-enter-active .more-info-panel,
.mask-reveal-leave-active .more-info-panel {
  transition:
    opacity 220ms var(--ease-out),
    transform 320ms var(--ease-out);
}

.mask-reveal-enter-from .more-info-panel,
.mask-reveal-leave-to .more-info-panel {
  opacity: 0;
  transform: scale(0.96);
}

@media (max-width: 760px) {
  .more-info-mask {
    padding: 10px;
  }

  .more-info-panel {
    max-height: calc(100svh - 20px);
    padding: 26px 20px;
    border-radius: 28px;
  }

  .more-info-grid {
    grid-template-columns: 1fr;
    margin-top: 42px;
  }

  .more-info-grid article {
    padding: 22px 0;
  }

  .more-info-grid article + article {
    padding-left: 0;
    border-top: 1px solid var(--border);
    border-left: 0;
  }

  .more-info-grid h3 {
    margin-top: 18px;
    font-size: 30px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mask-reveal-enter-active,
  .mask-reveal-leave-active,
  .mask-reveal-enter-active .more-info-panel,
  .mask-reveal-leave-active .more-info-panel {
    transition: opacity 120ms linear;
  }

  .mask-reveal-enter-from,
  .mask-reveal-leave-to,
  .mask-reveal-enter-from .more-info-panel,
  .mask-reveal-leave-to .more-info-panel {
    clip-path: none;
    transform: none;
  }
}
</style>
