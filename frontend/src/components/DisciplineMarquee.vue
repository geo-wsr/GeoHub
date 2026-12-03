<script setup>
import AppIcon from './AppIcon.vue'

const DISCIPLINES = [
  { key: 'library', icon: 'book', label: '学习资料' },
  { key: 'physical', icon: 'mountain', label: '自然地理' },
  { key: 'human', icon: 'building', label: '人文地理' },
  { key: 'remote', icon: 'satellite', label: '遥感' },
  { key: 'gis', icon: 'map', label: '地理信息科学' },
  { key: 'climate', icon: 'globe', label: '气候系统' },
  { key: 'network', icon: 'layers', label: '空间分析' },
  { key: 'community', icon: 'comment', label: '学习讨论' },
]
</script>

<template>
  <section class="discipline-marquee" aria-label="学科索引">
    <div class="discipline-marquee__track" aria-hidden="true">
      <div
        v-for="copy in 2"
        :key="copy"
        class="discipline-marquee__group"
        :class="{ 'is-clone': copy === 2 }"
      >
        <span
          v-for="item in DISCIPLINES"
          :key="`${copy}-${item.key}`"
          class="discipline-marquee__item"
        >
          <AppIcon :name="item.icon" :size="20" />
        </span>
      </div>
    </div>

    <ul class="sr-only">
      <li v-for="item in DISCIPLINES" :key="item.key">{{ item.label }}</li>
    </ul>
  </section>
</template>

<style scoped>
.discipline-marquee {
  margin: -44px 0 76px;
  overflow: hidden;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  mask-image: linear-gradient(90deg, transparent, black 8%, black 92%, transparent);
}

.discipline-marquee__track {
  display: flex;
  width: max-content;
  animation: discipline-scroll 28s linear infinite;
}

.discipline-marquee__group {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-right: 10px;
}

.discipline-marquee__item {
  display: grid;
  width: 54px;
  height: 54px;
  margin-block: 12px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-2);
  transition:
    color 180ms var(--ease-out),
    border-color 180ms var(--ease-out),
    transform 180ms var(--ease-out);
}

@media (hover: hover) and (pointer: fine) {
  .discipline-marquee:hover .discipline-marquee__track {
    animation-play-state: paused;
  }

  .discipline-marquee__item:hover {
    border-color: rgb(var(--brand-primary-rgb) / 0.35);
    color: var(--color-primary);
    transform: translateY(-2px);
  }
}

@keyframes discipline-scroll {
  to {
    transform: translate3d(-50%, 0, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .discipline-marquee {
    mask-image: none;
  }

  .discipline-marquee__track {
    width: 100%;
    justify-content: center;
    animation: none;
  }

  .discipline-marquee__group {
    flex-wrap: wrap;
    justify-content: center;
    padding-right: 0;
  }

  .discipline-marquee__group.is-clone {
    display: none;
  }
}

@media (max-width: 600px) {
  .discipline-marquee {
    margin: -24px 0 58px;
  }

  .discipline-marquee__item {
    width: 48px;
    height: 48px;
    border-radius: 16px;
  }
}
</style>
