<template>
  <template v-if="!hidden">
    <nav class="m-tabbar" aria-label="底部導航">
      <NuxtLink
        v-for="item in items"
        :key="item.label"
        :to="item.to"
        class="m-tabbar__item"
        :class="{ 'is-active': isActive(item) }"
      >
        <UIcon :name="item.icon" class="m-tabbar__icon" />
        <span class="m-tabbar__label">{{ item.label }}</span>
      </NuxtLink>
    </nav>
    <!-- 佔位：避免固定底欄遮擋頁尾內容 -->
    <div class="m-tabbar-spacer" aria-hidden="true" />
  </template>
</template>

<script setup lang="ts">
const route = useRoute()

// 產品詳情頁已有底部固定預訂欄，避免重疊
const hidden = computed(() => route.path.startsWith('/tour/'))

const items = [
  { label: '首頁', icon: 'i-lucide-home', to: '/' },
  { label: '行程', icon: 'i-lucide-map', to: '/category' },
  { label: '優惠', icon: 'i-lucide-ticket-percent', to: '/#offers' },
  { label: '客服', icon: 'i-lucide-headset', to: '/faq' },
  { label: '我的', icon: 'i-lucide-user', to: '#' }
]

function isActive(item: { to: string }) {
  if (item.to === '/') return route.path === '/' && route.hash !== '#offers'
  if (item.to === '/#offers') return route.path === '/' && route.hash === '#offers'
  if (item.to === '#') return false
  return route.path === item.to || route.path.startsWith(`${item.to}/`)
}
</script>

<style scoped>
.m-tabbar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1200;
  display: flex;
  align-items: stretch;
  min-height: var(--bottom-nav-height);
  padding-bottom: env(safe-area-inset-bottom);
  background: #fff;
  border-top: 1px solid var(--color-border);
  box-shadow: 0 -2px 12px rgba(15, 23, 42, 0.08);
}

.m-tabbar__item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 6px 0;
  color: var(--color-text-muted);
  transition: var(--transition);
}

.m-tabbar__item.is-active {
  color: var(--color-primary);
}

.m-tabbar__icon {
  font-size: 1.375rem;
}

.m-tabbar__label {
  font-size: 0.6875rem;
  font-weight: 600;
  line-height: 1;
}

.m-tabbar-spacer {
  height: calc(var(--bottom-nav-height) + env(safe-area-inset-bottom));
}

/* PC 端（>768px）不顯示底部導航 */
@media (min-width: 769px) {
  .m-tabbar,
  .m-tabbar-spacer {
    display: none;
  }
}
</style>
