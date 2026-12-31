<template>
  <PageBlocksView v-if="page" :doc="page" />
</template>

<script setup lang="ts">
/**
 * 通用動態路由：承接後台「通常頁管理」中新增的自訂單頁。
 *
 * - 靜態路由（about-us / privacy / terms / category / faq / branches …）優先，不會落到這裡
 * - 只匹配單段 slug；多段路徑、系統前綴（admin / api）一律按 404 處理
 * - 資料經 /api/public/pages/by-slug/:slug 讀「已發佈」快照；未發佈 / 不存在 → 404
 * - 登入管理員帶 ?preview=1 時讀草稿預覽
 */

// catch-all 在不同 slug 之間會複用同一元件實例：預設不會重跑 setup，
// 導致 SPA 內切換到不存在 / 未發佈的 slug 時不再觸發 404（渲染成空白 200 頁）。
// 以 fullPath 作頁面 key 強制重掛載，讓下方 `await state` + 404 判定重新執行。
definePageMeta({
  key: route => route.fullPath
})

const route = useRoute()
const siteUrl = String(useRuntimeConfig().public.siteUrl)

// catch-all 參數可能是陣列：只接受單段 slug
const segments = computed<string[]>(() => {
  const raw = route.params.slug
  if (Array.isArray(raw)) return raw.map(String)
  return raw ? [String(raw)] : []
})

const slug = computed(() => segments.value.join('/'))

const RESERVED_FIRST_SEGMENTS = new Set(['admin', 'api', 'images', '_nuxt'])

// 前台能渲染的模板：頁面已統一為 blocks（區塊文檔）。
// 庫中若出現未知模板（前端未同步升級 / 數據異常），不渲染空白 200 頁，直接按 404 處理。
const RENDERABLE_TEMPLATES = new Set(['blocks'])

// 僅在確定是合法單段 slug 時才取數
const validSlug = computed(() => {
  if (segments.value.length !== 1) return ''
  const s = segments.value[0] || ''
  if (!s || RESERVED_FIRST_SEGMENTS.has(s)) return ''
  return s
})

const { page, state } = useCmsPageBySlug(validSlug)

// 首次取數完成（SSR / 客戶端導航）後再判斷是否 404
await state
if (!validSlug.value || !page.value || !RENDERABLE_TEMPLATES.has(page.value.template)) {
  throw createError({ statusCode: 404, statusMessage: 'Page Not Found' })
}

const doc = computed(() => page.value)
const docTitle = computed(() => doc.value?.title || '')
const docSlug = computed(() => doc.value?.slug || slug.value)

// 結構化資料：麵包屑
useHead(() => {
  const current = doc.value
  if (!current) return {}
  const graphs: Record<string, unknown>[] = [
    breadcrumbSchema(siteUrl, [
      { label: '首頁', to: '/' },
      { label: docTitle.value, to: `/${docSlug.value}` }
    ])
  ]
  const description = current.seo?.description
  return {
    title: current.seo?.title || `${docTitle.value} | 旅遊360`,
    // 無描述時不輸出空的 meta description（空 description 對 SEO 反而有害）
    meta: description ? [{ name: 'description', content: description }] : [],
    script: [
      {
        type: 'application/ld+json',
        innerHTML: jsonLdGraph(graphs)
      }
    ]
  }
})
</script>
