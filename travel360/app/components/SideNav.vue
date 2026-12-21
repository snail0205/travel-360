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

    <a
      class="side-nav__whatsapp"
      :href="whatsappHref"
      target="_blank"
      rel="noopener noreferrer"
      data-track-placement="sidenav"
      aria-label="WhatsApp 報名"
    >
      <NuxtImg src="/images/whatsapp.webp" alt="WhatsApp" width="60" height="60" sizes="60px" loading="lazy" />
    </a>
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

const socials = [
  { name: 'Facebook', handle: '@travel 360', href: 'https://www.facebook.com/trave360', icon: 'i-lucide-facebook', color: '#3b5998' },
  { name: 'Instagram', handle: '@travel 360', href: 'https://www.instagram.com/fusongroup360?fbclid=IwY2xjawWRmDdleHRuA2FlbQIxMABwZG9mAWJyaWQRMTMyaU5sbmh0MlBwU3pvZVRzcnRjBmFwcF9pZBAyMjIwMzkxNzg4MjAwODkyAAEfsZEx33RGWoYzKd4k9tqE9uFPotQ0GM95-h8r2v24Koggs1rZ_rRdkm1ohKA_aem_cVew0ORwxc_8eibVPHgVAw', icon: 'i-lucide-instagram', color: '#cf2f79' },
  { name: 'YouTube', handle: '@travel 360', href: 'https://www.youtube.com/@360Travel-e1q', icon: 'i-lucide-youtube', color: '#ff0000' }
]

const whatsappHref = 'https://api.whatsapp.com/send/?phone=85267374688&text=%E4%BD%A0%E5%A5%BD%EF%BC%8C%E6%88%91%E8%A6%81%E8%AB%AE%E8%A9%A2&type=phone_number&app_absent=0'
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

/* 邊欄下方的 WhatsApp 按鈕 */
.side-nav__whatsapp {
  display: flex;
  width: 60px;
  height: 60px;
  transition: var(--transition);
}

.side-nav__whatsapp img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.side-nav__whatsapp:hover {
  transform: translateY(-2px) scale(1.05);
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
