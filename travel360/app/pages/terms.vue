<template>
  <PageBlocksView :doc="doc" />
</template>

<script setup lang="ts">
import type { BlocksPageDoc } from '~~/shared/cms/pages'
import { termsPage } from '~/data/pages'

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// 內容優先取 CMS 已發佈文檔，未初始化時回退 app/data/pages.ts 的內建文案
const { page } = useCmsPage('terms')
const doc = computed<BlocksPageDoc>(() => page.value ?? termsPage)

useHead({
  title: () => doc.value.seo.title || '用戶協議 | 旅遊360',
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        breadcrumbSchema(siteUrl, [
          { label: '首頁', to: '/' },
          { label: '用戶協議' }
        ])
      ])
    }
  ]
})

useSeoMeta({
  description: () => doc.value.seo.description
})
</script>
