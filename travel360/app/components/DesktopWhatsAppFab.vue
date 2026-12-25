<template>
  <a
    :href="whatsappHref"
    target="_blank"
    rel="noopener noreferrer"
    class="d-wa-fab"
    data-track-placement="desktop-fab"
    aria-label="WhatsApp 報名"
  >
    <NuxtImg src="/images/whatsapp.webp" alt="WhatsApp" width="60" height="60" sizes="60px" loading="lazy" />
  </a>
</template>

<script setup lang="ts">
const { global } = useCmsChrome()

// WhatsApp 連結改讀 CMS global 聯絡方式；為空時回退內建
const FALLBACK_HREF = 'https://api.whatsapp.com/send/?phone=85267374688&text=%E4%BD%A0%E5%A5%BD%EF%BC%8C%E6%88%91%E8%A6%81%E8%AB%AE%E8%A9%A2&type=phone_number&app_absent=0'
const whatsappHref = computed(
  () => global.value?.contacts.find(c => c.type === 'whatsapp')?.href || FALLBACK_HREF
)
</script>

<style scoped>
/* 桌機全局：僅 PC（>768px）顯示，移動端交由 MobileWhatsAppFab 處理 */
.d-wa-fab {
  display: none;
}

@media (min-width: 769px) {
  .d-wa-fab {
    position: fixed;
    left: 8px;
    bottom: 24px;
    z-index: 900;
    display: flex;
    width: 60px;
    height: 60px;
    transition: var(--transition);
    filter: drop-shadow(0 4px 12px rgba(15, 23, 42, 0.2));
  }

  .d-wa-fab img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .d-wa-fab:hover {
    transform: translateY(-2px) scale(1.05);
  }
}
</style>
