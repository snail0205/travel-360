<script setup lang="ts">
/**
 * 404 頁面（網址 /404）。
 * 不存在的路徑由 error.vue 判定 404 後先播短暫跳轉動效，再導向本頁；
 * 本頁不進公版外殼，自帶 Logo 頁首與頁尾。
 */
definePageMeta({ layout: false })

useHead({
  title: '404 找不到頁面 | 旅遊360',
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'description', content: '找不到此頁面' }
  ]
})

function onNavigate(to: string) {
  navigateTo(to)
}
</script>

<template>
  <ErrorView :status-code="404" @navigate="onNavigate" />
</template>
