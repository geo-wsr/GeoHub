<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

import AppIcon from './AppIcon.vue'

const STEPS = [
  {
    key: 'archive',
    icon: 'folder',
    title: '找到需要的资料',
    text: '按分类、标签和关键词定位课程材料，再把资料收藏到自己的学习路径中。',
  },
  {
    key: 'discussion',
    icon: 'comment',
    title: '让问题继续生长',
    text: '在论坛中发起讨论、补充图片与附件，让理解不只停留在单向浏览。',
  },
  {
    key: 'experiment',
    icon: 'globe',
    title: '把过程变成可操作的实验',
    text: '调整模型参数、观察地图与曲线同步变化，在不断试错中建立地理直觉。',
  },
]

const activeIndex = ref(0)
const stepRefs = ref([])
let observer = null

function setStepRef(element, index) {
  if (element) stepRefs.value[index] = element
}

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (visible) activeIndex.value = Number(visible.target.dataset.stepIndex)
    },
    { threshold: [0.2, 0.45, 0.7], rootMargin: '-26% 0px -34% 0px' },
  )
  stepRefs.value.forEach((element) => observer.observe(element))
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section class="narrative" aria-labelledby="narrative-title">
    <header v-reveal="{ variant: 'wipe' }" class="narrative__head">
      <h2 id="narrative-title">从资料到实验</h2>
    </header>

    <div class="narrative__body">
      <div class="narrative__visual" aria-hidden="true">
        <span class="narrative__orbit narrative__orbit--outer"></span>
        <span class="narrative__orbit narrative__orbit--inner"></span>
        <span class="narrative__cross"></span>

        <span
          v-for="(step, index) in STEPS"
          :key="step.key"
          class="narrative__glyph"
          :class="{ 'is-active': activeIndex === index }"
        >
          <AppIcon :name="step.icon" :size="92" :stroke-width="0.85" />
        </span>

        <span class="narrative__counter num">0{{ activeIndex + 1 }}</span>
      </div>

      <ol class="narrative__steps">
        <li
          v-for="(step, index) in STEPS"
          :key="step.key"
          :ref="(element) => setStepRef(element, index)"
          v-reveal="{ delay: index * 70 }"
          class="narrative__step"
          :class="{ 'is-active': activeIndex === index }"
          :data-step-index="index"
        >
          <span class="narrative__index num">0{{ index + 1 }}</span>
          <div class="narrative__copy">
            <span class="narrative__icon">
              <AppIcon :name="step.icon" :size="20" />
            </span>
            <h3>{{ step.title }}</h3>
            <p>{{ step.text }}</p>
          </div>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.narrative {
  position: relative;
  margin-bottom: 96px;
  padding: clamp(30px, 5vw, 72px) 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}

.narrative__head h2 {
  max-width: 880px;
  font-family: var(--font-display);
  font-size: clamp(46px, 6.5vw, 92px);
  font-weight: 500;
  line-height: 0.94;
  letter-spacing: -0.06em;
}

.narrative__body {
  display: grid;
  grid-template-columns: minmax(360px, 0.9fr) minmax(0, 1.1fr);
  gap: clamp(42px, 8vw, 130px);
  margin-top: 58px;
  align-items: start;
}

.narrative__visual {
  position: sticky;
  top: calc(var(--nav-height) + 42px);
  display: grid;
  min-height: min(58vw, 520px);
  place-items: center;
}

.narrative__orbit {
  position: absolute;
  border: 1px solid rgb(var(--brand-primary-rgb) / 0.2);
  border-radius: 50%;
}

.narrative__orbit--outer {
  width: min(38vw, 470px);
  aspect-ratio: 1;
  border-style: dashed;
}

.narrative__orbit--inner {
  width: min(28vw, 340px);
  aspect-ratio: 1;
  box-shadow:
    inset 0 0 80px rgb(var(--brand-primary-rgb) / 0.06),
    0 0 80px rgb(var(--brand-primary-rgb) / 0.04);
}

.narrative__cross {
  position: absolute;
  width: 74%;
  height: 74%;
  background:
    linear-gradient(90deg, transparent 49.9%, rgb(var(--brand-primary-rgb) / 0.15) 50%, transparent 50.1%),
    linear-gradient(0deg, transparent 49.9%, rgb(var(--brand-primary-rgb) / 0.15) 50%, transparent 50.1%);
}

.narrative__glyph {
  position: absolute;
  display: grid;
  width: 180px;
  height: 180px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 54px;
  background: var(--bg-elevated);
  box-shadow: var(--shadow-card);
  color: var(--color-primary);
  opacity: 0;
  transform: translate3d(0, 24px, 0) scale(0.94) rotate(-6deg);
  transition:
    opacity 280ms var(--ease-out),
    transform 440ms var(--ease-out);
}

.narrative__glyph.is-active {
  opacity: 1;
  transform: translate3d(0, 0, 0) scale(1) rotate(0);
}

.narrative__counter {
  position: absolute;
  right: 3%;
  bottom: 10%;
  color: var(--text-3);
  font-size: 12px;
  letter-spacing: 0.12em;
}

.narrative__steps {
  display: grid;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.narrative__step {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  gap: 20px;
  min-height: 340px;
  padding: 36px 0 72px;
  border-top: 1px solid var(--border);
  opacity: 0.42;
  transition: opacity 320ms var(--ease-out);
}

.narrative__step:last-child {
  border-bottom: 1px solid var(--border);
}

.narrative__step.is-active {
  opacity: 1;
}

.narrative__index {
  color: var(--text-3);
  font-size: 12px;
}

.narrative__copy {
  max-width: 620px;
}

.narrative__icon {
  display: grid;
  width: 44px;
  height: 44px;
  margin-bottom: 34px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--color-primary);
}

.narrative__copy h3 {
  font-family: var(--font-display);
  font-size: clamp(34px, 4vw, 54px);
  font-weight: 500;
  line-height: 1.08;
  letter-spacing: -0.045em;
}

.narrative__copy p {
  max-width: 560px;
  margin-top: 20px;
  color: var(--text-2);
  font-size: var(--fs-h3);
  line-height: 1.85;
  text-wrap: pretty;
}

@media (max-width: 900px) {
  .narrative {
    margin-bottom: 72px;
  }

  .narrative__body {
    grid-template-columns: 1fr;
    gap: 24px;
  }

  .narrative__visual {
    position: relative;
    top: auto;
    min-height: 330px;
  }

  .narrative__orbit--outer {
    width: 310px;
  }

  .narrative__orbit--inner {
    width: 230px;
  }

  .narrative__glyph {
    width: 150px;
    height: 150px;
    border-radius: 44px;
  }

  .narrative__steps {
    margin-top: 0;
  }

  .narrative__step {
    min-height: 0;
    padding: 28px 0 42px;
  }
}

@media (max-width: 600px) {
  .narrative__head h2 {
    font-size: 48px;
  }

  .narrative__visual {
    min-height: 280px;
  }

  .narrative__orbit--outer {
    width: 260px;
  }

  .narrative__orbit--inner {
    width: 190px;
  }

  .narrative__glyph {
    width: 126px;
    height: 126px;
    border-radius: 38px;
  }

  .narrative__step {
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .narrative__glyph {
    transform: none;
    transition: none;
  }

  .narrative__glyph.is-active {
    opacity: 1;
  }

  .narrative__step {
    opacity: 1;
    transition: none;
  }
}
</style>
