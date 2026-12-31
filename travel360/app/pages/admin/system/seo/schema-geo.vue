<script setup lang="ts">
/**
 * SEO / GEO 設置 · 結構化與 GEO 源（/admin/system/seo/schema-geo）。
 */
import SeoSchemaGeo from '~/components/admin/seo/SeoSchemaGeo.vue'

const { form, overview } = inject<ReturnType<typeof useSeoConfig>>('seo-state')!
const showToast = inject<(message: string) => void>('seo-toast')!
const siteUrl = computed(() => overview.value?.siteUrl || '')
</script>

<template>
  <SeoSchemaGeo :config="form" :overview="overview" :site-url="siteUrl" @toast="showToast" />
</template>
