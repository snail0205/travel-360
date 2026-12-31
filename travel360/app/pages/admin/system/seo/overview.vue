<script setup lang="ts">
/**
 * SEO / GEO 設置 · 總覽與體檢（/admin/system/seo/overview）。
 */
import SeoOverview from '~/components/admin/seo/SeoOverview.vue'
import type { SeoViewKey } from '~/composables/useSeoConfig'

const { form, overview, activeIssues, issueStats, overviewLoading, isPublished } =
  inject<ReturnType<typeof useSeoConfig>>('seo-state')!
const navigate = inject<(key: SeoViewKey, issueId?: string) => void>('seo-navigate')!
</script>

<template>
  <SeoOverview
    :config="form"
    :overview="overview"
    :issues="activeIssues"
    :stats="issueStats"
    :loading="overviewLoading"
    :published="isPublished"
    @navigate="navigate"
  />
</template>
