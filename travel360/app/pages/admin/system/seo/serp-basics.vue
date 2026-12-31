<script setup lang="ts">
/**
 * SEO / GEO 設置 · 基礎與 SERP 呈現（/admin/system/seo/serp-basics）。
 */
import SeoSerpBasics from '~/components/admin/seo/SeoSerpBasics.vue'

const { form, overview } = inject<ReturnType<typeof useSeoConfig>>('seo-state')!
const siteUrl = computed(() => overview.value?.siteUrl || '')
</script>

<template>
  <SeoSerpBasics :config="form" :site-url="siteUrl" />
</template>
