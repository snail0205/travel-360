<template>
  <div class="layout">
    <AppHeader />
    <main class="main">
      <slot />
    </main>
    <AppFooter />
    <!-- 移動端全局底部導航 -->
    <MobileBottomNav />
    <!-- 移動端全局吸附式 WhatsApp 按鈕 -->
    <MobileWhatsAppFab />
    <!-- 桌機全局 WhatsApp 按鈕 -->
    <DesktopWhatsAppFab />
  </div>
</template>

<style scoped>
.layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.main {
  flex: 1;
  padding-top: var(--header-height);
}

@media (max-width: 768px) {
  .main {
    padding-top: var(--header-height-mobile);
  }
}
</style>
