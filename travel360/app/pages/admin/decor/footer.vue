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
      <div>
        <h1 class="cms-page-title">頁腳</h1>
        <p class="cms-page-sub">
          設定前台頁腳的分組與連結（如「關於我們」「客戶服務」「熱門目的地」），停用的分組或連結不會顯示。
        </p>
      </div>
    </div>

    <FooterEditor />
  </div>
</template>
