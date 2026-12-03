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
</script>

<template>
  <section class="section home-labs glass-panel" aria-labelledby="home-labs-title">
    <header class="home-labs__head">
      <div>
        <span class="home-labs__number num" aria-hidden="true">03</span>
        <h2 id="home-labs-title">可视化实验室</h2>
        <p>提供四套可调整参数、实时查看结果的交互实验，覆盖人文地理、GIS 与自然地理。</p>
      </div>

      <div class="home-labs__aside">
        <span class="home-labs__metric">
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
        v-for="(lab, labIndex) in labs"
        :key="lab.id"
        v-reveal="{ delay: labIndex * 60, y: 22 }"
        class="home-lab-card"
        :class="{
          'home-lab-card--lead': labIndex === 0,
          'home-lab-card--compact': labIndex === 1 || labIndex === 2,
          'home-lab-card--wide': labIndex === 3,
        }"
        :to="{ name: 'visualization-lab', params: { lab: lab.id } }"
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
          <span class="home-lab-card__meta">{{ lab.groupTitle }} · {{ lab.subtitle }}</span>
          <strong class="home-lab-card__title">{{ lab.title }}</strong>
          <span class="home-lab-card__desc">{{ lab.description }}</span>
          <span class="home-lab-card__tags">
            <span v-for="tag in lab.tags" :key="tag">{{ tag }}</span>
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
  margin-bottom: 88px;
  padding: clamp(26px, 4.5vw, 54px);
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
  font-size: clamp(210px, 33vw, 500px);
  line-height: 0.8;
  letter-spacing: -0.09em;
  pointer-events: none;
}

.home-labs__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px;
  align-items: end;
  gap: 40px;
  margin-bottom: 30px;
}

.home-labs__number {
  display: block;
  margin-bottom: 10px;
  color: var(--color-secondary);
  font-size: 11px;
  letter-spacing: 0.14em;
}

.home-labs__head h2 {
  font-family: var(--font-display);
  font-size: clamp(42px, 5vw, 70px);
  font-weight: 500;
  line-height: 0.98;
  letter-spacing: -0.055em;
}

.home-labs__head p {
  max-width: 720px;
  margin-top: 16px;
  color: var(--text-2);
  font-size: var(--fs-h4);
  line-height: 1.8;
  text-wrap: pretty;
}

.home-labs__aside {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 20px;
  padding-left: 24px;
  border-left: 1px solid var(--border-strong);
}

.home-labs__metric {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--color-primary);
}

.home-labs__metric strong {
  font-size: 62px;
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
  color: var(--text-2);
}

.home-labs__more:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
  text-decoration: none;
}

.home-labs__grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(250px, auto));
  gap: 18px;
}

.home-lab-card {
  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 28px;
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
  transform: translateY(-5px);
  border-color: var(--border-strong);
  box-shadow: var(--shadow-card-hover);
  color: var(--text-1);
  text-decoration: none;
}

.home-lab-card:focus-visible {
  outline: 3px solid var(--color-primary);
  outline-offset: 3px;
}

.home-lab-card--lead {
  grid-row: 1 / 3;
  grid-column: span 7;
}

.home-lab-card--compact {
  grid-column: span 5;
}

.home-lab-card--wide {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: minmax(280px, 0.78fr) minmax(0, 1.22fr);
  min-height: 280px;
}

.home-lab-card__media {
  position: relative;
  display: block;
  min-height: 0;
  overflow: hidden;
  background: var(--bg-hover);
  border-bottom: 1px solid var(--border);
}

.home-lab-card--lead .home-lab-card__media {
  flex: 1 1 auto;
  min-height: 360px;
}

.home-lab-card--compact .home-lab-card__media {
  height: 142px;
  flex: none;
}

.home-lab-card--wide .home-lab-card__media {
  order: 2;
  border-bottom: 0;
  border-left: 1px solid var(--border);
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
  padding: 0;
  border: 1px solid rgb(255 255 255 / 0.28);
  border-radius: var(--radius-pill);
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
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 22px;
}

.home-lab-card--lead .home-lab-card__body {
  flex: 0 0 auto;
  padding: clamp(24px, 3vw, 36px);
}

.home-lab-card--wide .home-lab-card__body {
  order: 1;
  justify-content: center;
  padding: clamp(26px, 4vw, 44px);
}

.home-lab-card__meta {
  color: var(--color-secondary);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.home-lab-card__title {
  margin-top: 8px;
  font-family: var(--font-display);
  font-size: 23px;
  font-weight: 500;
  letter-spacing: -0.035em;
  line-height: 1.2;
}

.home-lab-card--lead .home-lab-card__title {
  max-width: 540px;
  font-size: clamp(33px, 4.2vw, 52px);
  line-height: 1.08;
}

.home-lab-card--wide .home-lab-card__title {
  font-size: clamp(30px, 3.4vw, 44px);
  line-height: 1.1;
}

.home-lab-card__desc {
  display: -webkit-box;
  max-width: 620px;
  margin-top: 11px;
  overflow: hidden;
  color: var(--text-2);
  font-size: var(--fs-small);
  line-height: 1.8;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
}

.home-lab-card--compact .home-lab-card__desc {
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.home-lab-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 15px;
}

.home-lab-card__tags span {
  padding: 3px 9px;
  border: 1px solid rgb(var(--brand-primary-rgb) / 0.12);
  border-radius: var(--radius-pill);
  background: var(--color-primary-soft);
  color: var(--color-primary);
  font-size: 10px;
}

@media (max-width: 1080px) {
  .home-labs__grid {
    grid-template-rows: repeat(2, minmax(230px, auto));
  }

  .home-lab-card--lead {
    grid-column: span 7;
  }

  .home-lab-card--compact {
    grid-column: span 5;
  }

  .home-lab-card__open {
    opacity: 1;
    transform: none;
  }
}

@media (max-width: 900px) {
  .home-labs {
    margin-bottom: 70px;
  }

  .home-labs__head {
    grid-template-columns: 1fr;
    gap: 24px;
  }

  .home-labs__aside {
    justify-content: flex-start;
    gap: 16px;
    padding: 16px 0 0;
    border-top: 1px solid var(--border);
    border-left: 0;
  }

  .home-labs__metric strong {
    font-size: 48px;
  }

  .home-labs__more {
    margin-left: auto;
  }

  .home-labs__grid {
    grid-template-columns: 1fr;
    grid-template-rows: none;
  }

  .home-lab-card--lead,
  .home-lab-card--compact,
  .home-lab-card--wide {
    grid-row: auto;
    grid-column: 1;
  }

  .home-lab-card--lead {
    min-height: 0;
  }

  .home-lab-card--lead .home-lab-card__media {
    aspect-ratio: 16 / 9;
    min-height: 0;
    flex: none;
  }

  .home-lab-card--compact .home-lab-card__media {
    height: auto;
    aspect-ratio: 16 / 8;
  }

  .home-lab-card--wide {
    display: flex;
  }

  .home-lab-card--wide .home-lab-card__media {
    order: 0;
    aspect-ratio: 16 / 8;
    border-bottom: 1px solid var(--border);
    border-left: 0;
  }

  .home-lab-card--wide .home-lab-card__body {
    order: 1;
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
    flex-wrap: wrap;
  }

  .home-labs__more {
    margin-left: auto;
  }

  .home-lab-card {
    border-radius: 22px;
  }

  .home-lab-card--lead .home-lab-card__title {
    font-size: 30px;
  }

  .home-lab-card__open {
    opacity: 1;
    transform: none;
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
