<script setup lang="ts">
/**
 * 全屏編輯器外殼（旅遊攻略 / 目的地專題編輯頁使用）。
 * 不渲染後台左側導航與頂欄，整個視口交給編輯器三欄版面。
 * 仍保留登入態檢查與 noindex，與後台其餘頁面一致。
 */
import '~/assets/styles/admin-fonts.css'
import '~/assets/styles/admin.css'
import '~/assets/styles/admin-editor.css'

useHead({
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

onMounted(async () => {
  try {
    await $fetch('/api/admin/auth/me')
  } catch {
    await navigateTo('/admin/login')
  }
})
</script>

<template>
  <div class="ed-shell">
    <slot />
  </div>
</template>
