<script setup lang="ts">
/**
 * 舊路徑：分類映射與標籤已併入「全局設定」（/admin/decor/global#mappings）。
 * 保留此入口僅作轉址，避免舊書籤或外部連結失效。
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '分類映射與標籤 | 旅遊360 CMS' })

await navigateTo('/admin/decor/global#mappings', { replace: true })
</script>

<template>
  <div class="cms-page">
    <div class="cms-card cms-empty">正在前往全局設定…</div>
  </div>
</template>
