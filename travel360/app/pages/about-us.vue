<template>
  <PageBlocksView :doc="doc" />
</template>

<script setup lang="ts">
import type { BlocksPageDoc } from '~~/shared/cms/pages'
import { aboutPage } from '~/data/pages'

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// 內容優先取 CMS 已發佈文檔，未初始化時回退 app/data/pages.ts 的內建文案
const { page } = useCmsPage('about-us')
const doc = computed<BlocksPageDoc>(() => page.value ?? aboutPage)

const breadcrumbItems = [
  { label: '首頁', to: '/' },
  { label: '關於我們', to: '/about-us' }
]

// 牌照號碼與 Logo 讀 CMS 全局設定（brand.licenceNo / brand.logo），未填時回退預設值
const { global: cmsGlobal } = useCmsChrome()
const agencyLicenceNo = computed(() => {
  const brand = (cmsGlobal.value?.brand ?? {}) as { licenceNo?: string }
  return brand.licenceNo?.trim() || '354516'
})
const agencyLogoPath = computed(() => {
  const brand = (cmsGlobal.value?.brand ?? {}) as { logo?: string }
  return brand.logo?.trim() || '/images/travel-360-logo.webp'
})

useHead(() => ({
  title: doc.value.seo.title || '關於我們 | 旅遊360',
  // 結構化資料：麵包屑 + 旅行社品牌實體（與首頁共用同一 @id）
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        breadcrumbSchema(siteUrl, breadcrumbItems),
        travelAgencySchema(siteUrl, agencyLicenceNo.value, agencyLogoPath.value)
      ])
    }
  ]
}))

useSeoMeta({
  description: () => doc.value.seo.description
})
</script>
