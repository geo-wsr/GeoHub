<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import { useTheme } from '@/stores/theme'
import { LAB_GROUPS } from '@/visualization/catalog'
import AppIcon from './AppIcon.vue'

const theme = useTheme()

const labs = computed(() =>
  LAB_GROUPS.flatMap((group) =>
    group.labs.map((lab) => ({
      ...lab,
      groupTitle: group.title,
    })),
  ),
)

const visibleLabs = computed(() => labs.value.slice(0, 3))
</script>

<template>
  <section class="section home-labs glass-panel" aria-labelledby="home-labs-title">
    <header class="home-labs__head">
      <div>
        <span class="home-labs__number num" aria-hidden="true">03</span>
        <h2 id="home-labs-title">可视化实验室</h2>
      </div>

      <div class="home-labs__aside">
        <span class="home-labs__metric" :aria-label="`共 ${labs.length} 个交互实验`">
          <AppIcon name="layers" :size="18" />
          <strong class="num">{{ String(labs.length).padStart(2, '0') }}</strong>
        </span>
        <RouterLink
          class="home-labs__more"
          :to="{ name: 'visualization' }"
          aria-label="查看全部实验"
        >
          <AppIcon name="arrowRight" :size="18" />
        </RouterLink>
      </div>
    </header>

    <div class="home-labs__grid">
      <RouterLink
        v-for="(lab, labIndex) in visibleLabs"
        :key="lab.id"
        v-reveal="{ delay: labIndex * 60, y: 18 }"
        class="home-lab-card"
        :to="{ name: 'visualization-lab', params: { lab: lab.id } }"
        :aria-label="`进入${lab.title}实验室`"
      >
        <span class="home-lab-card__media">
          <img
            :src="theme.mode === 'dark' ? lab.imageDark : lab.image"
            :alt="lab.imageAlt"
            decoding="async"
          />
          <span class="home-lab-card__index num">0{{ labIndex + 1 }}</span>
          <span class="home-lab-card__open" aria-hidden="true">
            <AppIcon name="arrowRight" :size="14" />
          </span>
        </span>

        <span class="home-lab-card__body">
          <span class="home-lab-card__group">{{ lab.groupTitle }}</span>
          <strong class="home-lab-card__title">{{ lab.title }}</strong>
          <span class="home-lab-card__tags">
            <span v-for="tag in lab.tags.slice(0, 2)" :key="tag">{{ tag }}</span>
          </span>
        </span>
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.home-labs {
  position: relative;
  isolation: isolate;
  margin-bottom: 64px;
  padding: clamp(24px, 3.6vw, 44px);
  overflow: hidden;
  border-radius: var(--radius-xl);
}

.home-labs::before {
  content: 'LAB';
  position: absolute;
  top: -0.24em;
  right: 0.01em;
  z-index: -1;
  color: rgb(var(--brand-primary-rgb) / 0.055);
  font-family: var(--font-display);
  font-size: clamp(180px, 28vw, 420px);
  line-height: 0.8;
  letter-spacing: -0.09em;
  pointer-events: none;
}

.home-labs__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 28px;
  margin-bottom: 24px;
}

.home-labs__number {
  display: block;
  margin-bottom: 8px;
  color: var(--color-secondary);
  font-size: 11px;
  letter-spacing: 0.14em;
}

.home-labs__head h2 {
  font-family: var(--font-display);
  font-size: clamp(40px, 4.6vw, 64px);
  font-weight: 500;
  line-height: 0.98;
  letter-spacing: -0.055em;
}

.home-labs__aside {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 18px;
  padding-left: 22px;
  border-left: 1px solid var(--border-strong);
}

.home-labs__metric {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--color-primary);
}

.home-labs__metric strong {
  font-size: 54px;
  font-weight: 400;
  letter-spacing: -0.08em;
  line-height: 0.8;
}

.home-labs__more {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 1px solid var(--border-strong);
  border-radius: 50%;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-2);
}

.home-labs__more:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
  text-decoration: none;
}

.home-labs__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.home-lab-card {
  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 26px;
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.1), transparent 46%),
    var(--bg-card);
  box-shadow: var(--shadow-card);
  color: var(--text-1);
  transition:
    transform 0.38s var(--ease),
    border-color var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease);
}

.home-lab-card:hover {
  transform: translateY(-4px);
  border-color: var(--border-strong);
  box-shadow: var(--shadow-card-hover);
  color: var(--text-1);
  text-decoration: none;
}

.home-lab-card:focus-visible {
  outline: 3px solid var(--color-primary);
  outline-offset: 3px;
}

.home-lab-card__media {
  position: relative;
  display: block;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  border-bottom: 1px solid var(--border);
  background: var(--bg-hover);
}

.home-lab-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  transition: transform 0.7s var(--ease), filter 0.4s var(--ease);
}

.home-lab-card:hover .home-lab-card__media img {
  filter: saturate(1.08) contrast(1.02);
  transform: scale(1.025);
}

.home-lab-card__index {
  position: absolute;
  top: 14px;
  left: 14px;
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 0.24);
  border-radius: 50%;
  background: rgb(6 20 22 / 0.54);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.22);
  color: #f3fbf8;
  font-size: 10px;
}

.home-lab-card__open {
  position: absolute;
  right: 14px;
  bottom: 14px;
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 1px solid rgb(255 255 255 / 0.28);
  border-radius: 50%;
  background: rgb(6 20 22 / 0.58);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.2);
  color: #f3fbf8;
  opacity: 0;
  transform: translateY(6px);
  transition: opacity var(--dur-fast) var(--ease), transform var(--dur-fast) var(--ease);
}

.home-lab-card:hover .home-lab-card__open,
.home-lab-card:focus-visible .home-lab-card__open {
  opacity: 1;
  transform: translateY(0);
}

.home-lab-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 20px;
}

.home-lab-card__group {
  color: var(--color-secondary);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.home-lab-card__title {
  margin-top: 8px;
  font-family: var(--font-display);
  font-size: clamp(24px, 2.4vw, 32px);
  font-weight: 500;
  letter-spacing: -0.04em;
  line-height: 1.14;
}

.home-lab-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: auto;
  padding-top: 16px;
}

.home-lab-card__tags span {
  padding: 3px 9px;
  border: 1px solid rgb(var(--brand-primary-rgb) / 0.12);
  border-radius: var(--radius-pill);
  background: var(--color-primary-soft);
  color: var(--color-primary);
  font-size: 10px;
}

@media (max-width: 860px) {
  .home-labs {
    margin-bottom: 54px;
  }

  .home-labs__head {
    align-items: center;
  }

  .home-labs__grid {
    display: flex;
    margin-right: -20px;
    padding: 2px 20px 12px 0;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: thin;
  }

  .home-lab-card {
    width: min(82vw, 350px);
    min-width: min(82vw, 350px);
    scroll-snap-align: start;
  }

  .home-lab-card__open {
    opacity: 1;
    transform: none;
  }
}

@media (max-width: 600px) {
  .home-labs {
    padding: 24px 18px;
    border-radius: 30px;
  }

  .home-labs__head h2 {
    font-size: 38px;
    white-space: nowrap;
  }

  .home-labs__aside {
    gap: 12px;
    padding-left: 14px;
  }

  .home-labs__metric strong {
    font-size: 44px;
  }

  .home-lab-card {
    border-radius: 22px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-lab-card,
  .home-lab-card__media img,
  .home-lab-card__open {
    transition: none;
  }

  .home-lab-card:hover,
  .home-lab-card:hover .home-lab-card__media img {
    transform: none;
  }
}
</style>
