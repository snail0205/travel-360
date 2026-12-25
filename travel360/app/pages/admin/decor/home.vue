<script setup lang="ts">
/**
 * 首頁裝修（/admin/decor/home）：編輯首頁區塊順序與配置，保存草稿 / 發佈 / 撤回。
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '首頁裝修 | 旅遊360 CMS' })
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <div>
        <h1 class="cms-page-title">首頁裝修</h1>
        <p class="cms-page-sub">
          調整前台首頁的區塊順序與內容；區塊可控制裝置（PC / 手機）與啟用狀態，發佈後才對外生效。
        </p>
      </div>
    </div>
    <HomeEditor />
  </div>
</template>
