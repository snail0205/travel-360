<script setup lang="ts">
import { defineLink } from '@unhead/vue'

const route = useRoute()

// 當前頁面對應的純淨 Markdown 鏡像（與 server/middleware/markdown.ts 路由一致）
const markdownHref = computed(() => {
  const path = route.path.replace(/\/+$/, '') || '/'
  if (path === '/') return '/index.md'
  if (path === '/category') {
    const cat = typeof route.query.cat === 'string' ? route.query.cat : ''
    return cat ? `/category/index.md?cat=${encodeURIComponent(cat)}` : '/category/index.md'
  }
  if (path === '/faq') return '/faq/index.md'
  if (path.startsWith('/tour/') || path.startsWith('/guide/')) return `${path}/index.md`
  return null
})

// 註：google-site-verification（站點驗證碼）改由前台 layout 依 CMS 全局設定注入，
// 見 app/layouts/default.vue；本檔只負責與頁面路徑相關的 Markdown / sitemap 連結。
useHead(() => ({
  link: [
    // rel 非 unhead 內建清單（alternate/sitemap 以外）時，需以 defineLink 包裝才能通過型別檢查
    ...(markdownHref.value
      ? [defineLink({ rel: 'alternate', type: 'text/markdown', href: markdownHref.value })]
      : []),
    defineLink({ rel: 'describedby', type: 'text/markdown', href: '/llms.txt' }),
    defineLink({ rel: 'api-catalog', href: '/.well-known/api-catalog' }),
    defineLink({ rel: 'sitemap', type: 'application/xml', href: '/sitemap.xml' })
  ]
}))
</script>

<template>
  <UApp>
    <NuxtLayout>
      <NuxtRouteAnnouncer />
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
