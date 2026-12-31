<script setup lang="ts">
/**
 * 站內搜索（/admin/system/search，需求文檔 §12 P1）。
 *
 * 設定前台站內搜索的行為：開關、佔位文案、每頁結果數、內容範圍與權重、熱詞、同義詞。
 * 資料落點：cms_modules.key='search'，整份草稿 / 發佈 / 撤回，前台由 /api/public/search 消費。
 * 編輯器見 components/admin/SearchEditor.vue。
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '站內搜索 | 旅遊360 CMS' })
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">站內搜索</h1>
    </div>

    <SearchEditor />
  </div>
</template>
