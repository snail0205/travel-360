<template>
  <a
    :href="whatsappLink"
    target="_blank"
    rel="noopener"
    class="m-wa-fab"
    :class="{ 'm-wa-fab--above-bar': isTourDetail }"
    data-track-placement="mobile-fab"
    aria-label="WhatsApp 查詢"
  >
    <NuxtImg src="/images/whatsapp.webp" alt="" width="40" height="40" sizes="34px" loading="lazy" />
  </a>
</template>

<script setup lang="ts">
const route = useRoute()
const { global } = useCmsChrome()

// 產品詳情頁底部為固定預訂操作欄（.m-actionbar），其餘頁面為底部導航（.m-tabbar）
const isTourDetail = computed(() => route.path.startsWith('/tour/'))

// WhatsApp 連結改讀 CMS global 聯絡方式；為空時回退內建
const FALLBACK_HREF = `https://api.whatsapp.com/send/?phone=85267374688&text=${encodeURIComponent('你好，我想查詢旅遊產品及報名詳情。')}`
const whatsappLink = computed(
  () => global.value?.contacts.find(c => c.type === 'whatsapp')?.href || FALLBACK_HREF
)
</script>

<style scoped>
/* 桌機預設隱藏，僅移動端顯示 */
.m-wa-fab {
  display: none;
}

@media (max-width: 768px) {
  .m-wa-fab {
    position: fixed;
    right: 14px;
    /* 吸附於底部導航（.m-tabbar）上方 */
    bottom: calc(var(--bottom-nav-height) + env(safe-area-inset-bottom) + 14px);
    z-index: 1490;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.22);
    transition: transform 0.18s ease;
  }

  /* 產品詳情頁：吸附於底部預訂操作欄上方 */
  .m-wa-fab--above-bar {
    bottom: calc(74px + env(safe-area-inset-bottom));
  }

  .m-wa-fab img {
    width: 34px;
    height: 34px;
    object-fit: contain;
  }

  .m-wa-fab:active {
    transform: scale(0.92);
  }
}
</style>
