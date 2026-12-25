<script setup lang="ts">
/**
 * 後台「建設中」佔位頁。
 *
 * 側邊欄已按完整資訊架構列出所有模組，但部分模組（目的地專題、行程線路、旅遊攻略、
 * 常見問題、頁面裝修、導航與頁腳、SEO 設置…）尚未開發，這裡統一做一個佔位頁，
 * 避免點擊出現 404。
 *
 * 路由優先級：Nuxt 中靜態/具名路由優先於 catch-all，因此
 * /admin、/admin/media、/admin/decor/global、/admin/login 不受本頁影響。
 * 後續開發某個模組時，直接新增對應的同名頁面即可自動覆蓋本頁，無需改動這裡。
 */
definePageMeta({ layout: 'admin' })

const route = useRoute()
useHead({ title: '建設中 | 旅遊360 CMS' })

/** 已經完成的頁面，供佔位頁提示 */
const READY = [
  { label: '內容工作台', to: '/admin' },
  { label: '媒體庫', to: '/admin/media' },
  { label: '首頁裝修', to: '/admin/decor/home' },
  { label: '首頁 Banner', to: '/admin/decor/banners' },
  { label: '全局設定', to: '/admin/decor/global' },
  { label: '導航菜單', to: '/admin/decor/nav' },
  { label: '頁腳', to: '/admin/decor/footer' },
  { label: '頁面管理', to: '/admin/content/pages' },
  { label: '常見問題', to: '/admin/content/faq-groups' },
  { label: '分行管理', to: '/admin/content/branches' },
  { label: 'Sitemap 與 301', to: '/admin/system/redirects' }
]
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <div>
        <h1 class="cms-page-title">模組建設中</h1>
        <p class="cms-page-sub">此功能將在後續階段開發，敬請期待。</p>
      </div>
    </div>

    <div class="cms-card">
      <div class="cms-empty">
        <p>目前的路徑：<code>{{ route.path }}</code></p>
        <p>已完成的模組：</p>
        <p class="links">
          <NuxtLink v-for="item in READY" :key="item.to" class="cms-btn cms-btn--sm" :to="item.to">
            {{ item.label }}
          </NuxtLink>
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cms-empty {
  text-align: center;
  padding: 24px 0;
}

code {
  padding: 2px 6px;
  font-size: 13px;
  background: #f3f4f6;
  border-radius: 4px;
}

.links {
  display: flex;
  gap: 8px;
  justify-content: center;
  margin-top: 8px;
}
</style>
