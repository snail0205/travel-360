<script setup lang="ts">
/**
 * 舊路徑 /admin/decor/banners 已合併進首頁 Page Builder（/admin/decor/home）。
 * 保留此頁僅為了讓舊書籤 / 連結自動跳到「Banner 管理」模式。
 */
definePageMeta({ layout: 'editor' })
await navigateTo('/admin/decor/home?view=banners', { replace: true })
</script>

<template>
  <div />
</template>
