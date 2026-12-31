<script setup lang="ts">
/**
 * SEO / GEO 設置 · 抓取與引用監測（/admin/system/seo/crawling-geo）。
 */
import SeoCrawlingGeo from '~/components/admin/seo/SeoCrawlingGeo.vue'

const { form, overview } = inject<ReturnType<typeof useSeoConfig>>('seo-state')!
const showToast = inject<(message: string) => void>('seo-toast')!
const siteUrl = computed(() => overview.value?.siteUrl || '')
</script>

<template>
  <SeoCrawlingGeo :config="form" :overview="overview" :site-url="siteUrl" @toast="showToast" />
</template>
