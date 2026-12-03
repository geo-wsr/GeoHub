<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { ADMIN_URL, errorMessage } from '@/api'
import { authState, signOut } from '@/stores/auth'
import { notificationState, refreshUnread } from '@/stores/notification'
import { pushToast } from '@/stores/toast'
import AppIcon from './AppIcon.vue'
import ThemeToggle from './ThemeToggle.vue'
import UserAvatar from './UserAvatar.vue'

const route = useRoute()
const router = useRouter()

const keyword = ref('')
const scrolled = ref(false)
const menuOpen = ref(false)
const mobileNavOpen = ref(false)

const isLoggedIn = computed(() => Boolean(authState.user))
const isAdmin = computed(() => Boolean(authState.user?.is_staff))

// 主站三大板块；首页由左侧站点标志进入。
const NAV = [
  {
    key: 'materials',
    label: '资料分享',
    to: { name: 'materials' },
    children: [
      { label: '全部资料', icon: 'folder', to: { name: 'materials' } },
      {
        label: '下载最多',
        icon: 'download',
        to: { name: 'materials', query: { ordering: 'downloads' } },
      },
      { label: '上传资料', icon: 'upload', to: { name: 'upload' } },
    ],
  },
  {
    key: 'forum',
    label: '论坛',
    to: { name: 'forum' },
    children: [
      { label: '全部讨论', icon: 'comment', to: { name: 'forum' } },
      {
        label: '热门话题',
        icon: 'sort',
        to: { name: 'forum', query: { ordering: 'hot' } },
      },
      { label: '发起讨论', icon: 'plus', to: { name: 'topic-new' } },
    ],
  },
  {
    key: 'visualization',
    label: '可视化实验室',
    to: { name: 'visualization' },
    children: [
      { label: '实验索引', icon: 'layers', to: { name: 'visualization' } },
      {
        label: '自然地理',
        icon: 'globe',
        to: { name: 'visualization', hash: '#physical' },
      },
      {
        label: '人文地理',
        icon: 'building',
        to: { name: 'visualization', hash: '#human' },
      },
      {
        label: 'GIS与遥感',
        icon: 'satellite',
        to: { name: 'visualization', hash: '#gis' },
      },
    ],
  },
]

const activeNav = computed(() => {
  const name = route.name
  if (['materials', 'material-detail', 'upload'].includes(name)) return 'materials'
  if (['forum', 'topic-detail', 'topic-new'].includes(name)) return 'forum'
  if (['visualization', 'visualization-lab'].includes(name)) return 'visualization'
  return ''
})

function handleScroll() {
  scrolled.value = window.scrollY > 4
}

/** 点击空白处收起用户菜单 */
function handleDocumentClick(event) {
  if (!event.target.closest?.('.user-entry')) menuOpen.value = false
  if (!event.target.closest?.('.mobile-nav-panel, .mobile-nav-toggle')) {
    mobileNavOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true })
  document.addEventListener('click', handleDocumentClick)
  handleScroll()
  refreshUnread()
})

watch(() => authState.user?.id, refreshUnread)
watch(() => route.fullPath, () => {
  mobileNavOpen.value = false
  menuOpen.value = false
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll)
  document.removeEventListener('click', handleDocumentClick)
})

function submitSearch() {
  const value = keyword.value.trim()
  mobileNavOpen.value = false
  router.push({ name: 'search', query: value ? { q: value } : {} })
}

async function handleLogout() {
  menuOpen.value = false
  try {
    await signOut()
    pushToast('已退出登录', 'success')
    router.push({ name: 'home' })
  } catch (error) {
    pushToast(errorMessage(error), 'error')
  }
}
</script>

<template>
  <header class="site-header" :class="{ 'is-scrolled': scrolled }">
    <div class="container site-header__inner">
      <RouterLink to="/" class="brand">
        <span class="brand__logo"><AppIcon name="contour" :size="20" /></span>
        <span class="brand__text">泉盒子的GeoHub</span>
      </RouterLink>

      <nav class="main-nav" aria-label="主导航">
        <div
          v-for="item in NAV"
          :key="item.key"
          class="main-nav__group"
        >
          <RouterLink
            class="main-nav__link"
            :class="{ 'is-active': activeNav === item.key }"
            :to="item.to"
            aria-haspopup="menu"
          >
            {{ item.label }}
            <AppIcon class="main-nav__chevron" name="chevronRight" :size="12" />
          </RouterLink>

          <div class="main-nav__submenu" role="menu">
            <RouterLink
              v-for="child in item.children"
              :key="child.label"
              :to="child.to"
              role="menuitem"
            >
              <span class="main-nav__submenu-icon">
                <AppIcon :name="child.icon" :size="17" />
              </span>
              <span>{{ child.label }}</span>
            </RouterLink>
          </div>
        </div>
      </nav>

      <div class="header-actions">
        <form class="search" role="search" @submit.prevent="submitSearch">
          <AppIcon class="search__icon" name="search" :size="16" />
          <input
            v-model="keyword"
            class="search__input"
            type="search"
            placeholder="搜索资料或帖子"
            aria-label="全局搜索"
          />
        </form>

        <ThemeToggle />

        <button
          class="mobile-nav-toggle"
          type="button"
          :aria-expanded="mobileNavOpen"
          aria-controls="mobile-site-nav"
          :aria-label="mobileNavOpen ? '关闭主导航' : '打开主导航'"
          @click.stop="mobileNavOpen = !mobileNavOpen"
        >
          <AppIcon :name="mobileNavOpen ? 'close' : 'menu'" :size="18" />
        </button>

        <RouterLink
          v-if="isLoggedIn"
          class="bell"
          :to="{ name: 'profile', query: { tab: 'notifications' } }"
          aria-label="站内通知"
          title="站内通知"
        >
          <AppIcon name="bell" :size="18" />
          <span v-if="notificationState.unread" class="bell__badge num">
            {{ notificationState.unread > 99 ? '99+' : notificationState.unread }}
          </span>
        </RouterLink>

        <div class="user-entry">
          <button
            v-if="isLoggedIn"
            class="user-entry__trigger"
            type="button"
            :aria-expanded="menuOpen"
            aria-haspopup="menu"
            @click="menuOpen = !menuOpen"
          >
              <UserAvatar
                :name="authState.user.display_name"
                :src="authState.user.avatar_url"
                :size="30"
              />
          </button>
          <RouterLink v-else class="btn btn--secondary btn--sm" :to="{ name: 'login' }">
            登录
          </RouterLink>

          <Transition name="menu">
            <div v-if="menuOpen && isLoggedIn" class="user-menu" role="menu">
              <div class="user-menu__head">
                <strong>{{ authState.user.display_name }}</strong>
                <span class="user-menu__account">
                  @{{ authState.user.username }}
                  <template v-if="isAdmin"> · 管理员</template>
                </span>
              </div>
              <RouterLink
                class="user-menu__item"
                :to="{ name: 'profile' }"
                @click="menuOpen = false"
              >
                <AppIcon name="user" :size="16" />个人中心
              </RouterLink>
              <RouterLink
                class="user-menu__item"
                :to="{ name: 'upload' }"
                @click="menuOpen = false"
              >
                <AppIcon name="upload" :size="16" />
                {{ isAdmin ? '直接上传资料' : '提交上传资料' }}
              </RouterLink>
              <RouterLink
                v-if="isAdmin"
                class="user-menu__item"
                :to="{ name: 'review' }"
                @click="menuOpen = false"
              >
                <AppIcon name="check" :size="16" />资料审核
              </RouterLink>
              <a v-if="isAdmin" class="user-menu__item" :href="ADMIN_URL">
                <AppIcon name="external" :size="16" />Django 后台
              </a>
              <button class="user-menu__item" type="button" @click="handleLogout">
                <AppIcon name="logout" :size="16" />退出登录
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </div>

    <Transition name="mobile-nav">
      <div v-if="mobileNavOpen" id="mobile-site-nav" class="mobile-nav-panel">
        <nav class="mobile-nav-links" aria-label="移动端主导航">
          <RouterLink
            v-for="item in NAV"
            :key="item.key"
            :to="item.to"
            :class="{ 'is-active': activeNav === item.key }"
          >
            {{ item.label }}
            <AppIcon name="chevronRight" :size="15" />
          </RouterLink>
          <RouterLink to="/" :class="{ 'is-active': route.name === 'home' }">
            首页
            <AppIcon name="chevronRight" :size="15" />
          </RouterLink>
        </nav>
        <form class="mobile-search" role="search" @submit.prevent="submitSearch">
          <AppIcon name="search" :size="17" />
          <input
            v-model="keyword"
            type="search"
            placeholder="搜索资料或帖子"
            aria-label="全局搜索"
          />
          <button type="submit">搜索</button>
        </form>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
.site-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  height: var(--nav-height);
  background: transparent;
  border: 0;
  pointer-events: none;
}

.site-header__inner {
  pointer-events: auto;
  height: 62px;
  margin-top: 10px;
  padding: 0 12px 0 18px;
  border: 1px solid var(--border);
  border-radius: 22px;
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.12), transparent 42%),
    color-mix(in srgb, var(--bg-nav-solid) 54%, transparent);
  box-shadow: var(--shadow-nav);
  -webkit-backdrop-filter: blur(30px) saturate(190%);
  backdrop-filter: blur(30px) saturate(190%);
  transition: background-color var(--dur-theme) var(--ease),
    border-color var(--dur-fast) var(--ease), box-shadow var(--dur-fast) var(--ease);
}

.site-header.is-scrolled .site-header__inner {
  border-color: var(--border-strong);
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.16), transparent 42%),
    color-mix(in srgb, var(--bg-nav-solid) 70%, transparent);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.2),
    0 24px 56px -30px rgb(0 20 20 / 0.62);
}

.site-header__inner {
  display: flex;
  align-items: center;
  gap: 24px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 9px;
  flex: none;
  color: var(--text-1);
  font-size: var(--fs-h3);
  font-weight: var(--fw-semibold);
}

.brand:hover {
  color: var(--color-primary);
}

.brand__logo {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1px solid rgb(255 255 255 / 0.24);
  border-radius: 11px;
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.2), transparent 45%),
    var(--color-primary);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.32), 0 8px 18px -10px var(--color-primary-glow);
  color: var(--on-primary);
}

.main-nav {
  display: flex;
  align-items: center;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.main-nav__group {
  position: relative;
}

.main-nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  color: var(--text-2);
  font-size: var(--fs-h3);
  font-weight: var(--fw-medium);
  white-space: nowrap;
  transition: color var(--dur-fast) var(--ease), background-color var(--dur-fast) var(--ease),
    border-color var(--dur-fast) var(--ease);
}

.main-nav__chevron {
  opacity: 0.5;
  transform: rotate(90deg);
  transition: opacity 160ms var(--ease-out), transform 180ms var(--ease-out);
}

.main-nav__group:hover .main-nav__chevron,
.main-nav__group:focus-within .main-nav__chevron {
  opacity: 1;
  transform: rotate(-90deg) translateX(1px);
}

.main-nav__submenu {
  position: absolute;
  top: calc(100% + 2px);
  left: 0;
  z-index: 60;
  display: grid;
  min-width: 220px;
  padding: 8px;
  border: 1px solid var(--border-strong);
  border-radius: 20px;
  background: color-mix(in srgb, var(--bg-nav-solid) 96%, transparent);
  box-shadow: var(--shadow-card-hover);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translate3d(0, -5px, 0) scale(0.97);
  transform-origin: top left;
  transition:
    opacity 160ms var(--ease-out),
    transform 180ms var(--ease-out),
    visibility 0s linear 180ms;
}

.main-nav__group:hover .main-nav__submenu,
.main-nav__group:focus-within .main-nav__submenu {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translate3d(0, 0, 0) scale(1);
  transition-delay: 0s;
}

.main-nav__submenu a {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 6px 10px;
  border-radius: 12px;
  color: var(--text-2);
  font-size: var(--fs-h4);
  white-space: nowrap;
  transition:
    color 160ms var(--ease-out),
    background-color 160ms var(--ease-out);
}

.main-nav__submenu a:hover,
.main-nav__submenu a:focus-visible {
  background: var(--bg-hover);
  color: var(--color-primary);
  text-decoration: none;
}

.main-nav__submenu-icon {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
}

.main-nav__link::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 3px;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--color-primary);
  opacity: 0;
  transform: translateX(-50%) scale(0);
  transition: opacity var(--dur-fast) var(--ease), transform var(--dur-fast) var(--ease);
}

.main-nav__link:hover,
.main-nav__link.is-active {
  color: var(--color-primary);
  text-decoration: none;
}

.main-nav__link.is-active {
  border-color: var(--border);
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
}

.main-nav__link.is-active::after {
  opacity: 1;
  transform: translateX(-50%) scale(1);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex: none;
}

.mobile-nav-toggle {
  display: none;
  width: 36px;
  height: 36px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-2);
  cursor: pointer;
}

.mobile-nav-toggle:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.mobile-nav-panel {
  position: fixed;
  top: calc(var(--nav-height) - 6px);
  left: 12px;
  right: 12px;
  z-index: 49;
  padding: 14px 18px 20px;
  border: 1px solid var(--border-strong);
  border-radius: 24px;
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.12), transparent 44%),
    color-mix(in srgb, var(--bg-nav-solid) 86%, transparent);
  box-shadow: var(--shadow-card-hover);
  -webkit-backdrop-filter: blur(34px) saturate(190%);
  backdrop-filter: blur(34px) saturate(190%);
  pointer-events: auto;
}

.mobile-nav-links {
  display: grid;
  max-width: calc(var(--max-width) - 24px);
  margin: 0 auto;
}

.mobile-nav-links a {
  display: flex;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  border-bottom: 1px solid var(--border);
  color: var(--text-2);
  font-size: var(--fs-h3);
}

.mobile-nav-links a.is-active {
  color: var(--color-primary);
  font-weight: var(--fw-semibold);
  background: var(--color-primary-soft);
}

.mobile-search {
  display: flex;
  max-width: var(--max-width);
  height: 44px;
  align-items: center;
  gap: 8px;
  margin: 14px auto 0;
  padding-left: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-3);
}

.mobile-search input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-1);
  font: inherit;
}

.mobile-search button {
  align-self: stretch;
  padding: 0 16px;
  border: 0;
  border-radius: 0 var(--radius-pill) var(--radius-pill) 0;
  background: var(--color-primary);
  color: var(--on-primary);
  cursor: pointer;
}

.mobile-nav-enter-active,
.mobile-nav-leave-active {
  transition: opacity var(--dur-fast) var(--ease), transform var(--dur-fast) var(--ease);
}

.mobile-nav-enter-from,
.mobile-nav-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.search {
  position: relative;
  display: flex;
  align-items: center;
}

.search__icon {
  position: absolute;
  left: 10px;
  color: var(--text-3);
  pointer-events: none;
}

.search__input {
  width: 200px;
  min-height: 36px;
  padding: 7px 12px 7px 32px;
  border: 1px solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-1);
  font-family: inherit;
  font-size: var(--fs-small);
  transition: border-color var(--dur-fast) var(--ease), box-shadow var(--dur-fast) var(--ease),
    width var(--dur-fast) var(--ease);
}

.search__input:focus {
  outline: none;
  width: 240px;
  border-color: var(--color-primary);
  box-shadow: var(--shadow-focus);
}

.user-entry {
  position: relative;
}

.bell {
  position: relative;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  color: var(--text-2);
  transition: color var(--dur-fast) var(--ease), border-color var(--dur-fast) var(--ease);
}

.bell:hover {
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.bell__badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 16px;
  padding: 0 4px;
  border-radius: var(--radius-pill);
  background: var(--color-accent);
  color: var(--on-accent);
  font-size: 10px;
  line-height: 16px;
  text-align: center;
}

.user-entry__trigger {
  display: block;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg-elevated);
  box-shadow: inset 0 1px 0 var(--glass-highlight);
  cursor: pointer;
}

.user-menu {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  min-width: 200px;
  padding: 7px;
  border: 1px solid var(--border-strong);
  border-radius: 18px;
  background: color-mix(in srgb, var(--bg-nav-solid) 96%, transparent);
  box-shadow: var(--shadow-card-hover);
}

.user-menu__head {
  display: flex;
  flex-direction: column;
  padding: 8px 10px 10px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 6px;
}

.user-menu__account {
  color: var(--text-3);
  font-size: var(--fs-small);
}

.user-menu__item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 12px;
  background: none;
  color: var(--text-2);
  font-size: var(--fs-body);
  text-align: left;
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease);
}

.user-menu__item:hover {
  background: var(--bg-hover);
  color: var(--color-primary);
  text-decoration: none;
}

.menu-enter-active,
.menu-leave-active {
  transition: opacity var(--dur-fast) var(--ease), transform var(--dur-fast) var(--ease);
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 1024px) {
  .site-header__inner {
    gap: 14px;
  }

  .main-nav {
    gap: 2px;
  }

  .search__input {
    width: 130px;
  }
}

@media (max-width: 840px) {
  .site-header__inner {
    height: 58px;
    margin-top: 8px;
    padding: 0 10px;
    justify-content: space-between;
    gap: 10px;
  }

  .main-nav,
  .search {
    display: none;
  }

  .header-actions {
    gap: 8px;
  }

  .mobile-nav-toggle {
    display: grid;
  }

  .mobile-nav-panel {
    left: 8px;
    right: 8px;
  }
}

@media (max-width: 520px) {
  .brand {
    gap: 7px;
    font-size: 15px;
  }

  .brand__logo {
    width: 28px;
    height: 28px;
    border-radius: 9px;
  }

  .header-actions {
    gap: 6px;
  }

  .theme-toggle,
  .bell,
  .mobile-nav-toggle {
    width: 34px;
    height: 34px;
  }
}
</style>
