<script setup lang="ts">
/**
 * 頁腳（/admin/decor/footer）：頁腳分組與連結，整份草稿 / 發佈 / 撤回。
 * 編輯器見 components/admin/FooterEditor.vue。
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '頁腳 | 旅遊360 CMS' })
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">頁腳</h1>
    </div>

    <FooterEditor />
  </div>
</template>
