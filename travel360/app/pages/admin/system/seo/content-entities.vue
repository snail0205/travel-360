<script setup lang="ts">
/**
 * SEO / GEO 設置 · 內容與實體規則（/admin/system/seo/content-entities）。
 */
import SeoContentEntities from '~/components/admin/seo/SeoContentEntities.vue'

const { form, overview } = inject<ReturnType<typeof useSeoConfig>>('seo-state')!
const siteUrl = computed(() => overview.value?.siteUrl || '')
</script>

<template>
  <SeoContentEntities :config="form" :site-url="siteUrl" />
</template>
