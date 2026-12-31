<script setup lang="ts">
/**
 * 前台公版外殼。
 * 依 CMS 全局設定（module:global）注入全站默認 SEO 後備值：
 *   默認標題 / 默認描述 / og:image / 站點驗證碼（google-site-verification）。
 * 回退順序（需求文檔 §7.2）：內容自身 SEO → 全局默認；
 * 頁面自身的 useHead 深度優先，故會覆蓋此處的後備值。
 */
import { defineLink } from '@unhead/vue'

const { global } = useCmsChrome()
const config = useRuntimeConfig().public

// 站點圖標（favicon）：CMS 全局設定 brand.favicon，未填時沿用 /favicon.ico
const favicon = computed(() => {
  const brand = (global.value?.brand ?? {}) as { favicon?: string }
  const value = typeof brand.favicon === 'string' ? brand.favicon.trim() : ''
  return value || '/favicon.ico'
})

const seo = computed(() => {
  const raw = (global.value?.seoDefaults ?? {}) as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  return {
    title: str(raw.title),
    description: str(raw.description),
    ogImage: str(raw.ogImage),
    // CMS 未填站點驗證碼時，沿用環境變數（NUXT_PUBLIC_GSC_VERIFICATION）
    verification: str(raw.verification) || String(config.gscVerification || '')
  }
})

useHead(() => {
  const { title, description, ogImage, verification } = seo.value
  const hasPlaceholder = title.includes('%s')
  return {
    // 含 %s 者作為標題模板；否則作為頁面未設定標題時的後備標題
    ...(title && !hasPlaceholder ? { title } : {}),
    ...(hasPlaceholder ? { titleTemplate: (t?: string) => title.replace('%s', t || '') } : {}),
    meta: [
      ...(description ? [{ name: 'description', content: description }] : []),
      ...(ogImage ? [{ property: 'og:image', content: ogImage }] : []),
      ...(verification ? [{ name: 'google-site-verification', content: verification }] : [])
    ],
    // rel='icon' 非 unhead 內建型別聯集，需以 defineLink 包裝
    link: [defineLink({ rel: 'icon', href: favicon.value })]
  }
})
</script>

<template>
  <div class="layout">
    <AppHeader />
    <main class="main">
      <slot />
    </main>
    <AppFooter />
    <!-- 移動端全局底部導航 -->
    <MobileBottomNav />
    <!-- 移動端全局吸附式 WhatsApp 按鈕 -->
    <MobileWhatsAppFab />
    <!-- 桌機全局 WhatsApp 按鈕 -->
    <DesktopWhatsAppFab />
  </div>
</template>

<style scoped>
.layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main {
  flex: 1;
  padding-top: var(--header-height);
}

@media (max-width: 768px) {
  .main {
    padding-top: var(--header-height-mobile);
  }
}
</style>
