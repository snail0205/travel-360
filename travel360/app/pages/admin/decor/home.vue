<script setup lang="ts">
/**
 * 首頁 Page Builder（/admin/decor/home，全屏三欄）。
 * 原「首頁裝修」與「首頁 Banner」已合併到這個入口：
 * 頂欄切換「頁面區塊」與「Banner 管理」，兩者共用同一份首頁配置。
 */
definePageMeta({ layout: 'editor' })
useHead({ title: '首頁 | 旅遊360 CMS' })
</script>

<template>
  <HomePageBuilder />
</template>
