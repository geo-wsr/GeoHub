<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { api } from '@/api'
import AppIcon from '@/components/AppIcon.vue'
import DisciplineMarquee from '@/components/DisciplineMarquee.vue'
import EmptyState from '@/components/EmptyState.vue'
import HeroCarousel from '@/components/HeroCarousel.vue'
import HomeLabShowcase from '@/components/HomeLabShowcase.vue'
import MaterialCard from '@/components/MaterialCard.vue'
import SkeletonCard from '@/components/SkeletonCard.vue'
import TopicCard from '@/components/TopicCard.vue'

const categories = ref([])
const latestMaterials = ref([])
const hotTopics = ref([])
const loading = ref(true)

const SITE_FEATURES = [
  {
    icon: 'folder',
    title: '资料分享',
  },
  {
    icon: 'comment',
    title: '论坛',
  },
  {
    icon: 'layers',
    title: '可视化实验室',
  },
]

const totalMaterials = computed(() =>
  categories.value.reduce((sum, item) => sum + (item.material_count || 0), 0),
)

onMounted(async () => {
  try {
    const [categoryList, latest, topics] = await Promise.all([
      api.categories(),
      api.latestMaterials(),
      api.topics({ ordering: 'hot', page_size: 2 }),
    ])
    categories.value = categoryList
    latestMaterials.value = latest
    hotTopics.value = Array.isArray(topics) ? topics : topics.results
  } catch {
    /* 各区块相互独立，失败时交给空状态兜底 */
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container home">
    <HeroCarousel class="rise-in" />
    <DisciplineMarquee />

    <section
      v-reveal
      class="section intro glass-panel"
      aria-labelledby="about-title"
    >
      <div class="intro__head">
        <div class="intro__heading">
          <span class="intro__symbol" aria-hidden="true">
            <AppIcon name="contour" :size="26" :stroke-width="1.2" />
          </span>
          <h2 id="about-title">
            <span class="intro__title-line">面向地理学学习的</span>
            <span class="intro__title-line">资料共享与可视化平台</span>
          </h2>
        </div>

        <div class="intro__aside">
          <div class="intro__stat-block">
            <strong class="num">{{ totalMaterials }}</strong>
            <span>份公开资料</span>
          </div>
        </div>
      </div>

      <ol class="intro__features">
        <li
          v-for="(item, itemIndex) in SITE_FEATURES"
          :key="item.title"
          v-reveal="{ delay: itemIndex * 70 }"
        >
          <span class="intro__feature-index num">{{ String(itemIndex + 1).padStart(2, '0') }}</span>
          <span class="intro__feature-icon">
            <AppIcon :name="item.icon" :size="17" />
          </span>
          <h3>{{ item.title }}</h3>
        </li>
      </ol>
    </section>

    <section class="section home-materials" aria-labelledby="latest-title">
      <div class="section-head">
        <div v-reveal="{ variant: 'wipe' }">
          <span class="section-number num" aria-hidden="true">02</span>
          <h2 id="latest-title">最新上传</h2>
        </div>
        <RouterLink
          v-reveal="{ delay: 60 }"
          class="section-head__more"
          :to="{ name: 'materials' }"
          aria-label="查看全部资料"
        >
          <AppIcon name="arrowRight" :size="18" />
        </RouterLink>
      </div>

      <div v-if="loading" class="home-material-grid">
        <SkeletonCard v-for="index in 3" :key="index" />
      </div>
      <div v-else-if="latestMaterials.length" class="home-material-grid">
        <MaterialCard
          v-for="(item, materialIndex) in latestMaterials.slice(0, 3)"
          :key="item.id"
          v-reveal="{ delay: materialIndex * 60 }"
          :material="item"
          compact
        />
      </div>
      <EmptyState v-else title="资料分享区还是空的">
        <template #action>
          <RouterLink class="btn btn--primary" :to="{ name: 'upload' }">上传资料</RouterLink>
        </template>
      </EmptyState>
    </section>

    <HomeLabShowcase v-reveal="{ y: 24 }" />

    <section class="section home-discussions" aria-labelledby="discussions-title">
      <div class="section-head">
        <div v-reveal="{ variant: 'wipe' }">
          <span class="section-number num" aria-hidden="true">04</span>
          <h2 id="discussions-title">热门讨论</h2>
        </div>
        <RouterLink
          v-reveal="{ delay: 60 }"
          class="section-head__more"
          :to="{ name: 'forum' }"
          aria-label="进入论坛"
        >
          <AppIcon name="arrowRight" :size="18" />
        </RouterLink>
      </div>

      <div v-if="loading" class="topic-grid">
        <SkeletonCard v-for="index in 2" :key="index" />
      </div>
      <div v-else-if="hotTopics.length" class="topic-grid">
        <TopicCard
          v-for="(item, topicIndex) in hotTopics"
          :key="item.id"
          v-reveal="{ delay: topicIndex * 80 }"
          :topic="item"
          :class="topicIndex === 0 ? 'topic-grid__lead' : 'topic-grid__offset'"
          compact
        />
      </div>
      <EmptyState v-else title="论坛还没有讨论">
        <template #action>
          <RouterLink class="btn btn--primary" :to="{ name: 'forum' }">进入论坛</RouterLink>
        </template>
      </EmptyState>
    </section>
  </div>
</template>

<style scoped>
.home {
  position: relative;
  padding-top: 30px;
  padding-bottom: 88px;
}

.section-head h2 {
  font-family: var(--font-display);
  font-size: clamp(36px, 4.2vw, 58px);
  font-weight: 500;
  line-height: 0.95;
  letter-spacing: -0.05em;
}

.section-head__more {
  display: grid;
  width: 44px;
  height: 44px;
  flex: none;
  place-items: center;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-2);
}

.section-head__more:hover {
  border-color: rgb(var(--brand-primary-rgb) / 0.38);
  background: rgb(var(--brand-primary-rgb) / 0.08);
  color: var(--color-primary);
  text-decoration: none;
}

.intro {
  position: relative;
  isolation: isolate;
  margin-bottom: 64px;
  padding: clamp(26px, 4vw, 46px);
  overflow: hidden;
  border-radius: var(--radius-xl);
}

.intro::before {
  content: '00';
  position: absolute;
  top: -0.2em;
  right: 0.02em;
  z-index: -1;
  color: rgb(var(--brand-primary-rgb) / 0.06);
  font-family: var(--font-display);
  font-size: clamp(190px, 28vw, 410px);
  line-height: 0.8;
  letter-spacing: -0.08em;
  pointer-events: none;
}

.intro__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 32px;
}

.intro__symbol {
  display: grid;
  width: 52px;
  height: 52px;
  margin-bottom: 18px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--color-secondary);
}

.intro__heading h2 {
  max-width: 860px;
  font-family: var(--font-display);
  font-size: clamp(36px, 4.2vw, 58px);
  font-weight: 500;
  line-height: 1.03;
  letter-spacing: -0.055em;
  text-wrap: balance;
}

.intro__title-line {
  display: block;
}

.intro__title-line + .intro__title-line {
  color: var(--color-primary);
}

.intro__aside {
  display: flex;
  align-items: center;
}

.intro__stat-block {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding-left: 28px;
  border-left: 1px solid var(--border-strong);
}

.intro__stat-block strong {
  color: var(--color-primary);
  font-size: clamp(52px, 6vw, 86px);
  font-weight: 400;
  letter-spacing: -0.08em;
  line-height: 0.78;
}

.intro__stat-block > span {
  color: var(--text-1);
  font-weight: var(--fw-medium);
}

.section-number {
  display: block;
  margin-bottom: 8px;
  color: var(--color-secondary);
  font-size: 11px;
  letter-spacing: 0.14em;
}

.intro__features {
  display: grid;
  grid-template-columns: 1.08fr 0.96fr 1fr;
  gap: 0;
  margin: 28px 0 0;
  padding: 0;
  border-top: 1px solid var(--border);
  list-style: none;
}

.intro__features li {
  position: relative;
  display: grid;
  grid-template-columns: auto auto 1fr;
  align-items: center;
  gap: 12px;
  min-height: 0;
  padding: 18px 28px 0 0;
}

.intro__features li + li {
  padding-left: 28px;
  border-left: 1px solid var(--border);
}

.intro__feature-index {
  color: var(--color-secondary);
  font-size: 10px;
  letter-spacing: 0.1em;
}

.intro__feature-icon {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--color-primary);
}

.intro__features h3 {
  font-size: var(--fs-h4);
  font-weight: var(--fw-semibold);
}

.home-material-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) repeat(2, minmax(0, 0.85fr));
  gap: 16px;
  align-items: stretch;
}

.topic-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  gap: 16px;
  align-items: stretch;
}

.topic-grid :deep(.t-card) {
  min-height: 0;
}

.topic-grid :deep(.topic-grid__lead .t-card__title) {
  max-width: 680px;
  font-family: var(--font-display);
  font-size: clamp(24px, 2.4vw, 32px);
  font-weight: 500;
  letter-spacing: -0.035em;
  line-height: 1.16;
}

@media (max-width: 1024px) {
  .intro__head {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 28px;
  }

  .home-material-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .home {
    padding-top: 22px;
  }

  .intro {
    margin-bottom: 54px;
  }

  .intro__head {
    grid-template-columns: 1fr;
  }

  .intro__stat-block {
    align-items: baseline;
    gap: 10px;
    padding: 18px 0 0;
    border-top: 1px solid var(--border);
    border-left: 0;
  }

  .intro__stat-block strong {
    font-size: 64px;
  }

  .intro__stat-block > span {
    margin-top: 0;
  }

  .intro__features {
    grid-template-columns: 1fr;
  }

  .intro__features li {
    padding: 16px 0;
  }

  .intro__features li + li {
    padding-left: 0;
    border-top: 1px solid var(--border);
    border-left: 0;
  }

  .home-material-grid,
  .topic-grid {
    display: flex;
    margin-right: -20px;
    padding: 2px 20px 12px 0;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: thin;
  }

  .home-material-grid > *,
  .topic-grid > * {
    width: min(82vw, 350px);
    min-width: min(82vw, 350px);
    scroll-snap-align: start;
  }

  .topic-grid :deep(.t-card) {
    height: 100%;
  }
}

@media (max-width: 600px) {
  .home {
    padding-bottom: 60px;
  }

  .intro {
    padding: 24px 20px;
    border-radius: 30px;
  }

  .intro__heading h2 {
    font-size: clamp(31px, 8.3vw, 40px);
  }

  .intro__aside {
    align-items: flex-start;
  }

  .intro__stat-block {
    flex-wrap: wrap;
  }

  .section-head {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }

  .section-head h2 {
    font-size: 42px;
  }

  .section-head__more {
    align-self: flex-start;
  }
}

</style>
