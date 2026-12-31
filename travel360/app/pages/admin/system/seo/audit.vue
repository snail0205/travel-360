<script setup lang="ts">
/**
 * SEO / GEO 設置 · 問題審計（/admin/system/seo/audit）。
 * 可由 ?issue=<id> 直接聚焦某一條問題（總覽隊列點擊時帶入）。
 */
import SeoAudit from '~/components/admin/seo/SeoAudit.vue'

const { form, overview, activeIssues, overviewLoading } = inject<ReturnType<typeof useSeoConfig>>('seo-state')!
const showToast = inject<(message: string) => void>('seo-toast')!
const scan = inject<() => void>('seo-scan')!

const route = useRoute()
const focusIssueId = computed(() => (typeof route.query.issue === 'string' ? route.query.issue : null))

function clearFocus() {
  if (route.query.issue) {
    void navigateTo({ path: route.path, query: {} }, { replace: true })
  }
}
</script>

<template>
  <SeoAudit
    :config="form"
    :issues="activeIssues"
    :overview="overview"
    :loading="overviewLoading"
    :focus-issue-id="focusIssueId"
    @toast="showToast"
    @scan="scan"
    @focus-clear="clearFocus"
  />
</template>
