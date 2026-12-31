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
      <h1 class="cms-page-title">導航菜單</h1>
    </div>

    <NavEditor />
  </div>
</template>
