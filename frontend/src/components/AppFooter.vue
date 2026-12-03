<template>
  <footer class="site-footer">
    <div class="container site-footer__inner">
      <p class="site-footer__line">泉盒子的GeoHub · 地理学习资料与可视化平台</p>
      <p class="site-footer__meta">
        资料分享 · 论坛 · 可视化实验室 ·
        <a :href="ADMIN_URL">管理后台</a>
      </p>
    </div>
  </footer>
</template>

<script setup>
// 后台地址随 API 域名走，跨域部署（Pages + Render）时不会指错站点
import { ADMIN_URL } from '@/api'
</script>

<style scoped>
.site-footer {
  margin-top: 64px;
  border-top: 1px solid var(--border);
  background:
    linear-gradient(145deg, rgb(255 255 255 / 0.08), transparent 46%),
    color-mix(in srgb, var(--bg-card-solid) 72%, transparent);
  transition: background-color var(--dur-theme) var(--ease),
    border-color var(--dur-theme) var(--ease);
}

.site-footer__inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 18px;
  padding-top: 28px;
  padding-bottom: 28px;
}

.site-footer__line {
  color: var(--text-2);
  font-size: var(--fs-h4);
}

.site-footer__meta {
  margin-top: 0;
  color: var(--text-3);
  font-size: var(--fs-small);
  text-align: right;
}

@media (max-width: 640px) {
  .site-footer {
    margin-top: 48px;
  }

  .site-footer__inner {
    grid-template-columns: 1fr;
  }

  .site-footer__meta {
    text-align: left;
  }
}
</style>
