<script setup>
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import { api, errorMessage } from '@/api'
import { authState } from '@/stores/auth'
import { pushToast } from '@/stores/toast'
import { categoryIcon, compactNumber, fileLabel, formatDay } from '@/utils/format'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  material: { type: Object, required: true },
  /** 横向卡片：用于首页「热门下载」左右滚动区 */
  horizontal: { type: Boolean, default: false },
  /** 首页主编推荐位：更大的标题、更完整的摘要与独立光场 */
  featured: { type: Boolean, default: false },
  /** 首页索引卡片：隐藏说明文字，只保留关键信息 */
  compact: { type: Boolean, default: false },
})

const router = useRouter()
const busy = ref(false)

const iconName = computed(() => categoryIcon(props.material.category?.slug))

/** 收藏/取消收藏：未登录时引导到登录页 */
async function toggleFavorite() {
  if (!authState.user) {
    pushToast('登录后即可收藏', 'info')
    router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
    return
  }
  if (busy.value) return
  busy.value = true
  try {
    const result = await api.toggleFavorite(props.material.id)
    props.material.is_favorited = result.is_favorited
    props.material.favorite_count = result.favorite_count
    pushToast(result.is_favorited ? '已加入收藏' : '已取消收藏', 'success')
  } catch (error) {
    pushToast(errorMessage(error), 'error')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <article
    class="m-card card"
    :class="{
      'm-card--horizontal': horizontal,
      'm-card--featured': featured,
      'm-card--compact': compact,
    }"
  >
    <span v-if="featured && !compact" class="m-card__feature">FEATURED / RECENT</span>

    <div class="m-card__top">
      <span class="m-card__cat">
        <AppIcon :name="iconName" :size="14" />
        {{ material.category?.name }}
      </span>
      <span class="m-card__ext">{{ fileLabel(material.file_ext) }}</span>
      <span v-if="material.is_external" class="m-card__ext m-card__ext--link">外链</span>
    </div>

    <RouterLink
      class="m-card__title"
      :to="{ name: 'material-detail', params: { id: material.id } }"
    >
      {{ material.title }}
    </RouterLink>

    <p v-if="!compact" class="m-card__desc">{{ material.description || '暂无简介' }}</p>

    <div class="m-card__tags">
      <RouterLink
        v-for="tag in material.tags.slice(0, 3)"
        :key="tag.id"
        class="pill pill--ghost"
        :to="{ name: 'materials', query: { tag: tag.name } }"
      >
        {{ tag.name }}
      </RouterLink>
    </div>

    <div class="m-card__foot">
      <span class="m-card__stat" :title="`下载 ${material.download_count} 次`">
        <AppIcon name="download" :size="14" />
        {{ compactNumber(material.download_count) }}
      </span>
      <span class="m-card__stat" :title="`评论 ${material.comment_count} 条`">
        <AppIcon name="comment" :size="14" />
        {{ compactNumber(material.comment_count) }}
      </span>
      <time class="m-card__date">{{ formatDay(material.created_at) }}</time>
      <button
        class="m-card__fav"
        :class="{ 'is-on': material.is_favorited }"
        type="button"
        :disabled="busy"
        :aria-label="material.is_favorited ? '取消收藏' : '收藏'"
        :title="material.is_favorited ? '取消收藏' : '收藏'"
        @click.prevent="toggleFavorite"
      >
        <AppIcon :name="material.is_favorited ? 'heartFilled' : 'heart'" :size="16" />
      </button>
    </div>
  </article>
</template>

<style scoped>
.m-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  height: 100%;
  overflow: hidden;
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.1), transparent 44%),
    var(--bg-card);
}

.m-card:hover {
  border-color: var(--border-strong);
  transform: translateY(-4px);
  box-shadow: var(--shadow-card-hover);
}

.m-card--horizontal {
  width: 268px;
  flex: none;
}

.m-card--featured {
  justify-content: flex-start;
  min-height: 100%;
  padding: clamp(28px, 3.4vw, 44px);
  background:
    radial-gradient(circle at 92% 4%, rgb(var(--brand-primary-rgb) / 0.2), transparent 34%),
    radial-gradient(circle at 10% 100%, rgb(var(--brand-secondary-rgb) / 0.11), transparent 38%),
    linear-gradient(145deg, rgb(255 255 255 / 0.14), transparent 46%),
    var(--bg-card);
}

.m-card--featured::after {
  content: '';
  position: absolute;
  right: -16%;
  bottom: -28%;
  width: 68%;
  aspect-ratio: 1;
  border: 1px solid rgb(var(--brand-primary-rgb) / 0.16);
  border-radius: 50%;
  box-shadow:
    0 0 0 48px rgb(var(--brand-primary-rgb) / 0.025),
    0 0 0 96px rgb(var(--brand-primary-rgb) / 0.018);
  pointer-events: none;
}

.m-card--compact {
  min-height: 218px;
  padding: 22px;
}

.m-card--compact .m-card__title {
  font-family: var(--font-display);
  font-size: clamp(23px, 2.2vw, 31px);
  font-weight: 500;
  line-height: 1.14;
  letter-spacing: -0.035em;
}

.m-card--compact .m-card__title,
.m-card--compact .m-card__tags {
  margin-top: 4px;
}

.m-card__feature {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-self: flex-start;
  margin-bottom: 12px;
  color: var(--color-secondary);
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.14em;
}

.m-card__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.m-card__cat {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  border-radius: var(--radius-pill);
  /* 分类标签：主色淡色底 + 主色文字 */
  background: var(--color-primary-soft);
  color: var(--color-primary);
  font-size: var(--fs-small);
  line-height: 1.7;
}

.m-card__ext {
  color: var(--text-3);
  font-family: var(--font-latin);
  font-size: var(--fs-small);
  letter-spacing: 0.04em;
}

/* 外链资料标记：文件不在本站，靠 CDN 分发 */
.m-card__ext--link {
  margin-left: 6px;
  padding: 0 6px;
  border-radius: var(--radius-pill);
  background: var(--color-accent-soft);
  color: var(--color-accent);
  letter-spacing: 0;
}

.m-card__title {
  position: relative;
  z-index: 1;
  color: var(--text-1);
  font-size: var(--fs-h3);
  font-weight: var(--fw-medium);
  line-height: var(--lh-title);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.m-card__title:hover {
  color: var(--color-primary);
}

.m-card--featured .m-card__title {
  max-width: 720px;
  font-family: var(--font-display);
  font-size: clamp(30px, 3.7vw, 48px);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: -0.045em;
  -webkit-line-clamp: 3;
  line-clamp: 3;
}

.m-card__desc {
  position: relative;
  z-index: 1;
  color: var(--text-2);
  font-size: var(--fs-small);
  line-height: var(--lh-body);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 38px;
}

.m-card--featured .m-card__desc {
  max-width: 660px;
  margin-top: 6px;
  font-size: var(--fs-h4);
  line-height: 1.85;
  -webkit-line-clamp: 4;
  line-clamp: 4;
}

.m-card__tags {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  min-height: 22px;
}

.m-card__foot {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  color: var(--text-3);
  font-size: var(--fs-small);
}

.m-card--featured .m-card__foot {
  margin-top: 18px;
}

.m-card__stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.m-card__date {
  margin-left: auto;
}

.m-card__fav {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--text-3);
  cursor: pointer;
  transition: color var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease);
}

.m-card__fav:hover {
  background: var(--bg-hover);
  color: var(--color-accent);
}

.m-card__fav.is-on {
  /* 收藏高亮使用强调色 */
  color: var(--color-accent);
}
</style>
