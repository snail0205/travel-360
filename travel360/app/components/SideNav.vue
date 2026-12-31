<template>
  <div class="side-nav">
    <aside class="side-nav__panel" aria-label="快捷入口">
      <NuxtLink
        v-for="item in navItems"
        :key="item.label"
        :to="item.to"
        class="side-nav__item"
        :title="item.label"
      >
        <span class="side-nav__icon-box">
          <UIcon :name="item.icon" class="side-nav__icon" />
        </span>
        <span class="side-nav__label">{{ item.label }}</span>
      </NuxtLink>

      <UPopover
        v-if="socials.length"
        mode="hover"
        :open-delay="100"
        :close-delay="150"
        :content="{ side: 'right', align: 'center', sideOffset: 10 }"
      >
        <button
          type="button"
          class="side-nav__item side-nav__item--follow"
          aria-haspopup="true"
          aria-label="關注我們"
        >
          <span class="side-nav__icon-box">
            <UIcon name="i-lucide-heart-handshake" class="side-nav__icon" />
          </span>
          <span class="side-nav__label">關注我們</span>
        </button>

        <template #content>
          <div class="side-nav__socials" role="menu" aria-label="社交媒體">
            <a
              v-for="social in socials"
              :key="social.name"
              :href="social.href"
              class="social-link"
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
            >
              <span class="social-link__circle">
                <UIcon :name="social.icon" class="social-link__logo" :style="{ color: social.color }" />
              </span>
              <span class="social-link__text">
                <span class="social-link__name">{{ social.name }}</span>
                <span class="social-link__handle">{{ social.handle }}</span>
              </span>
            </a>
          </div>
        </template>
      </UPopover>
    </aside>
  </div>
</template>

<script setup lang="ts">
// 5 個入口先映射到站內現有頁面
const navItems = [
  { label: '成團速遞', to: '/category', icon: 'i-lucide-plane-takeoff' },
  { label: '月刊', to: '/faq', icon: 'i-lucide-newspaper' },
  { label: '快閃優惠', to: '/category', icon: 'i-lucide-gift' },
  { label: '遊記列表', to: '/', icon: 'i-lucide-map' }
]

// 社交連結統一讀 CMS global.social；未初始化時回退內建。
// 空值 / '#' 佔位入口自動隱藏（方案 A19）。
const SOCIAL_META: Record<string, { icon: string; color: string; handle: string }> = {
  facebook: { icon: 'i-lucide-facebook', color: '#3b5998', handle: '@travel 360' },
  instagram: { icon: 'i-lucide-instagram', color: '#cf2f79', handle: '@travel 360' },
  youtube: { icon: 'i-lucide-youtube', color: '#ff0000', handle: '@travel 360' }
}

const fallbackSocials = [
  { name: 'Facebook', handle: '@travel 360', href: 'https://www.facebook.com/trave360', icon: 'i-lucide-facebook', color: '#3b5998' },
  { name: 'Instagram', handle: '@travel 360', href: 'https://www.instagram.com/fusongroup360', icon: 'i-lucide-instagram', color: '#cf2f79' },
  { name: 'YouTube', handle: '@travel 360', href: 'https://www.youtube.com/@360Travel-e1q', icon: 'i-lucide-youtube', color: '#ff0000' }
]

const { global } = useCmsChrome()

function isUsableHref(href: string | undefined | null): boolean {
  return /^https?:\/\//i.test(String(href ?? '').trim())
}

const socials = computed(() => {
  const list = global.value?.social ?? []
  if (!list.length) return fallbackSocials.filter(item => isUsableHref(item.href))
  return list
    .filter(item => isUsableHref(item.url))
    .map((item) => {
      const key = (item.id || item.name || '').toLowerCase()
      const meta = SOCIAL_META[key] ?? { icon: 'i-lucide-link', color: '#1a6dd4', handle: '' }
      return { name: item.name, handle: meta.handle, href: item.url, icon: meta.icon, color: meta.color }
    })
})
</script>

<style scoped>
/* 固定在視窗左緣、垂直居中（沿用 bigline 的 left-side-nav 佈局） */
.side-nav {
  position: fixed;
  top: 50%;
  left: 8px;
  transform: translateY(-50%);
  z-index: 900;
  display: none;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

/* 容器最大寬度 1280px，視窗達 1440px 才留得下左側邊欄 */
@media (min-width: 1440px) {
  .side-nav {
    display: flex;
  }
}

.side-nav__panel {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 88px;
  padding: 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(8px);
  box-shadow: var(--shadow-md);
}

.side-nav__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 4px;
  border-radius: var(--radius-sm);
  color: var(--color-text);
  text-align: center;
  transition: var(--transition);
}

.side-nav__item:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

/* button 觸發器需重置瀏覽器預設樣式 */
.side-nav__item--follow {
  width: 100%;
  border: 0;
  background: none;
  font: inherit;
  cursor: pointer;
}

.side-nav__icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
}

.side-nav__icon {
  width: 26px;
  height: 26px;
}

.side-nav__label {
  font-size: 0.75rem;
  line-height: 1.2;
  font-weight: 600;
  white-space: nowrap;
}

/* 「關注我們」彈層 */
.side-nav__socials {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 200px;
}

.social-link {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: var(--radius-sm);
  transition: var(--transition);
}

.social-link:hover {
  background: var(--color-primary-light);
}

.social-link__circle {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--color-bg);
}

.social-link__logo {
  width: 18px;
  height: 18px;
}

.social-link__text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.social-link__name {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text);
}

.social-link__handle {
  font-size: 0.6875rem;
  color: var(--color-text-muted);
}
</style>
