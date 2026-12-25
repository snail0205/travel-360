<script setup lang="ts">
/**
 * 導航菜單（/admin/decor/nav）：頂部導航的結構與連結，整份草稿 / 發佈 / 撤回。
 * 編輯器見 components/admin/NavEditor.vue。
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '導航菜單 | 旅遊360 CMS' })
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <div>
        <h1 class="cms-page-title">導航菜單</h1>
        <p class="cms-page-sub">
          設定前台頂部導航的項目與子選單；支援兩級結構，可指向頁面、目的地、攻略、旅行團或外部連結。
        </p>
      </div>
    </div>

    <NavEditor />
  </div>
</template>
