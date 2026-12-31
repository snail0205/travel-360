<template>
  <header ref="headerEl" class="header" :class="{ 'header--hidden': headerHidden }">
    <div class="container header-inner">
      <!-- Logo -->
      <NuxtLink to="/" class="logo">
        <NuxtImg
          :src="logoPath"
          :alt="logoAlt"
          class="logo-img"
          width="160"
          height="87"
          sizes="160px"
          loading="eager"
        />
      </NuxtLink>

      <!-- PC 导航（Nuxt UI NavigationMenu） -->
      <nav class="nav">
        <UNavigationMenu
          :items="navItems"
          orientation="horizontal"
          highlight
          color="primary"
        />
      </nav>

      <!-- 搜索 & 联系 -->
      <div class="header-actions">
        <div class="search-box whatsapp-box">
          <NuxtImg :src="whatsappIcon" alt="WhatsApp" width="40" height="40" sizes="40px" loading="eager" />
          <p class="mg-">WhatsApp 報名: {{ whatsappText }}</p>
        </div>
        <a :href="hotlineHref" class="hotline" data-track-placement="header-hotline">
          <span>報名熱線: {{ hotlineText }}</span>
        </a>
        <button class="menu-toggle" aria-label="選單" @click="menuOpen = !menuOpen">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <template v-if="!menuOpen">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </template>
            <template v-else>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </template>
          </svg>
        </button>
      </div>
    </div>

    <!-- 移动端菜单（与 PC 端导航保持一致） -->
    <transition name="slide">
      <nav v-if="menuOpen" class="mobile-menu">
        <NuxtLink
          v-for="item in navItems"
          :key="item.label"
          :to="item.to"
          class="mobile-link"
          :class="{ 'is-active': item.id === activeNavId }"
          @click="onMobileNavClick(item.id)"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>
    </transition>
  </header>
</template>

<script setup lang="ts">
const route = useRoute()
const isTourDetail = computed(() => route.path.startsWith('/tour/'))

// 導航項：CMS 有設定時用後台菜單，否則回退內建（旅行社不設自由行與郵輪）
type NavItem = { id: string; label: string; to: string }

const fallbackNav: NavItem[] = [
  { id: 'home', label: '首頁', to: '/' },
  { id: 'category', label: '旅行團', to: '/category' },
  { id: 'guangdong', label: '廣東短線', to: '/#guangdong' },
  { id: 'rail', label: '高鐵', to: '/high-speed-rail' },
  { id: 'blog', label: '攻略', to: '/#blog' },
  { id: 'branch', label: '分行地址', to: '/branches' },
  { id: 'about', label: '關於我們', to: '/about-us' }
]

const { global, menu } = useCmsChrome()

// 頁首 Logo：讀 CMS global.brand（桌面版 logo / logoAlt），為空時回退內建
const brand = computed(
  () => (global.value?.brand ?? null) as { logo?: string; logoAlt?: string } | null
)
const logoPath = computed(() => brand.value?.logo?.trim() || '/images/travel-360-logo.webp')
const logoAlt = computed(() => brand.value?.logoAlt?.trim() || '旅遊360 Travel 360 · 灃順集團')

const navSource = computed<NavItem[]>(() => {
  const items = menu.value?.items ?? []
  return items.length ? items.map(item => ({ id: item.id, label: item.label, to: item.to })) : fallbackNav
})

// 頁首右側聯絡資訊（CMS global；為空時回退內建）
const whatsappContact = computed(() => global.value?.contacts.find(c => c.type === 'whatsapp') ?? null)
const hotlineContact = computed(() => global.value?.contacts.find(c => c.type === 'phone') ?? null)
const whatsappText = computed(() => whatsappContact.value?.label || '85267374688')
const whatsappIcon = computed(() => whatsappContact.value?.icon || '/images/whatsapp-link.webp')
const hotlineText = computed(() => hotlineContact.value?.label || '2127 7577')
const hotlineHref = computed(() => hotlineContact.value?.href || 'tel:21277577')

// ===== 導航高亮：同一時間只亮一項 =====
// 首頁依滾動位置在「首頁 / 各錨點板塊」之間切換；其他頁面依路由匹配
const headerEl = ref<HTMLElement | null>(null)
const homeAnchorIds = computed(() =>
  navSource.value
    .filter(item => item.to.startsWith('/#'))
    .map(item => ({ id: item.id, anchor: item.to.slice(2) }))
)
const homeNavId = computed(() => navSource.value.find(item => item.to === '/')?.id ?? '')
const scrollSection = ref<string | null>(null)

const activeNavId = computed<string>(() => {
  if (route.path === '/') {
    if (scrollSection.value) return scrollSection.value
    // SSR 或尚未完成滾動偵測時的初始值：依網址 hash 決定
    const fromHash = homeAnchorIds.value.find(a => route.hash === `#${a.anchor}`)
    return fromHash?.id ?? homeNavId.value
  }
  const match = navSource.value.find(
    item => !item.to.startsWith('/#') && (route.path === item.to || route.path.startsWith(`${item.to}/`))
  )
  return match?.id ?? ''
})

// 點擊錨點後平滑滾動期間先鎖定點擊項，避免途中閃回其他項
let clickTarget: string | null = null
let clickTimer: ReturnType<typeof setTimeout> | undefined

function updateScrollSection() {
  if (!import.meta.client || route.path !== '/') return
  // 激活線：固定頁首底部再往下 24px（與 anchors 的 scroll-margin-top 對應）
  const line = (headerEl.value?.offsetHeight ?? 0) + 24
  const inRange = (anchor: string) => {
    const rect = document.getElementById(anchor)?.getBoundingClientRect()
    return !!rect && rect.top <= line && rect.bottom > line
  }

  if (clickTarget) {
    const target = homeAnchorIds.value.find(a => a.id === clickTarget)
    // 仍在平滑滾動途中：維持點擊項高亮
    if (target && !inRange(target.anchor)) return
    clickTarget = null
    if (clickTimer) clearTimeout(clickTimer)
  }

  // 僅在所屬板塊範圍內時點亮對應錨點項；
  // 其餘區塊（Hero 搜尋、產品列表之間的間隔區、為什麼選擇旅遊360、常見問題等）一律回到「首頁」
  const hit = homeAnchorIds.value.find(a => inRange(a.anchor))
  scrollSection.value = hit ? hit.id : homeNavId.value
}

function handleNavClick(id: string) {
  const item = navSource.value.find(i => i.id === id)
  if (!item || !item.to.startsWith('/#')) return
  clickTarget = id
  scrollSection.value = id
  if (clickTimer) clearTimeout(clickTimer)
  clickTimer = setTimeout(() => {
    clickTarget = null
    updateScrollSection()
  }, 1500)
}

const navItems = computed(() =>
  navSource.value.map(item => ({
    ...item,
    active: item.id === activeNavId.value,
    onSelect: () => handleNavClick(item.id)
  }))
)

function onMobileNavClick(id: string) {
  handleNavClick(id)
  menuOpen.value = false
}

const menuOpen = ref(false)
// 移動端產品詳情：頁面頂端顯示 header；向下滑動收起；向上滑動重新顯示
const headerHidden = useState<boolean>('mobile-detail-header-hidden', () => false)
let lastScrollY = 0

function handleScroll() {
  if (!import.meta.client) return
  updateScrollSection()
  const y = Math.max(0, window.scrollY)
  if (!isTourDetail.value || window.innerWidth > 768 || menuOpen.value) {
    headerHidden.value = false
    lastScrollY = y
    return
  }
  if (y <= 8) {
    headerHidden.value = false
    lastScrollY = y
    return
  }
  const delta = y - lastScrollY
  if (delta > 0) headerHidden.value = true
  else if (delta < 0) headerHidden.value = false
  lastScrollY = y
}

function handleHeaderResize() {
  if (import.meta.client && window.innerWidth > 768) headerHidden.value = false
  updateScrollSection()
}

watch(menuOpen, (val) => {
  if (import.meta.client) {
    document.body.style.overflow = val ? 'hidden' : ''
  }
  if (val) headerHidden.value = false
})

watch(() => route.fullPath, () => {
  headerHidden.value = false
  if (import.meta.client) {
    lastScrollY = window.scrollY
    nextTick(updateScrollSection)
  }
})

onMounted(() => {
  lastScrollY = window.scrollY
  nextTick(updateScrollSection)
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('resize', handleHeaderResize)
})

onBeforeUnmount(() => {
  if (clickTimer) clearTimeout(clickTimer)
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('resize', handleHeaderResize)
  headerHidden.value = false
  if (import.meta.client) document.body.style.overflow = ''
})
</script>

<style scoped>
.header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: var(--header-height);
  background: rgba(255, 255, 255, 0.98);
  backdrop-filter: blur(12px);
  box-shadow: var(--shadow-sm);
  z-index: 1000;
  transition: transform 0.28s ease, box-shadow 0.28s ease;
  will-change: transform;
}

.header--hidden {
  transform: translateY(-105%);
  pointer-events: none;
  box-shadow: none;
}

.header-inner {
  /* 內容寬度佔整個 header（視口）的 75%，居中 */
  width: 75%;
  max-width: none;
  margin: 0 auto;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 24px;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.logo-img {
  height: 52px;
  width: auto;
  display: block;
}

.nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: 16px;
}

.header-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 16px;
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
}

.whatsapp-box {
  display: inline-flex; /* 或 flex，视你 header 的整体布局而定 */
  align-items: center;
  gap: 8px; /* 图片和文字之间的间距，可按需改成 6px / 10px / 12px */
}

.search-icon {
  position: absolute;
  left: 12px;
  width: 18px;
  height: 18px;
  color: var(--color-text-muted);
}

.search-input {
  width: 220px;
  padding: 9px 14px 9px 38px;
  border: 1px solid var(--color-border);
  border-radius: 24px;
  font-size: 0.8125rem;
  background: var(--color-bg);
  transition: var(--transition);
}

.search-input:focus {
  outline: none;
  border-color: var(--color-primary);
  background: #fff;
  width: 260px;
}

.hotline {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--color-accent);
  font-weight: 700;
  font-size: 0.9375rem;
  white-space: nowrap;
}

.hotline svg {
  width: 18px;
  height: 18px;
}

.menu-toggle {
  display: none;
  width: 40px;
  height: 40px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}

.menu-toggle svg {
  width: 24px;
  height: 24px;
  color: var(--color-text);
}

.mobile-menu {
  position: fixed;
  top: var(--header-height);
  left: 0;
  right: 0;
  background: #fff;
  box-shadow: var(--shadow-lg);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mobile-link {
  padding: 14px 16px;
  font-size: 1rem;
  border-radius: 10px;
  color: var(--color-text);
}

.mobile-link:hover,
.mobile-link.is-active {
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 600;
}

.slide-enter-active,
.slide-leave-active {
  transition: all 0.3s ease;
}

.slide-enter-from,
.slide-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* ===== 頁首緊湊模式 =====
   這一行（LOGO + 導航 + WhatsApp + 報名熱線）自然寬度約 1300px，
   而 .header-inner 預設只佔視口的 75%（1440 視口下僅 1080px）：
   空間不足時 .header-actions 被 flex 壓縮，WhatsApp 文字折成多行並與熱線重疊。
   以下在 1025–1900px 逐檔放寬容器寬度、收緊間距、縮小字級，維持單行；
   ≥1901px 與 ≤1024px（移動端）完全不套用，外觀與原本一致。 */

@media (min-width: 1025px) and (max-width: 1900px) {
  /* 內容寬度改為近乎滿寬；1920px 時仍為 1440px，與原本 75% 完全相同 */
  .header-inner {
    width: 100%;
    max-width: 1440px;
    padding: 0 24px;
  }
}

@media (min-width: 1025px) and (max-width: 1400px) {
  /* 檔位 1：收緊間距，並縮小 LOGO、導航與聯絡資訊字級 */
  .header-inner {
    gap: 16px;
    padding: 0 20px;
  }

  .nav {
    margin-left: 8px;
  }

  .logo-img {
    height: 44px;
  }

  .header-actions {
    gap: 12px;
  }

  .whatsapp-box {
    gap: 6px;
  }

  .whatsapp-box img {
    width: 36px;
    height: 36px;
  }

  .whatsapp-box p,
  .hotline {
    font-size: 0.8125rem;
  }

  .nav :deep([data-slot='link']) {
    font-size: 0.8125rem;
    padding-left: 10px;
    padding-right: 10px;
  }
}

@media (min-width: 1025px) and (max-width: 1200px) {
  /* 檔位 2：容器再收緊；導航超過 5 項時隱藏末尾兩項次要入口，換取可讀字級 */
  .header-inner {
    gap: 12px;
    padding: 0 16px;
  }

  .logo-img {
    height: 40px;
  }

  .nav :deep([data-slot='item']:nth-child(n + 6)) {
    display: none;
  }
}

@media (max-width: 1024px) {
  /* 移動端：內容滿寬，僅保留「左側 LOGO + 右側漢堡菜單」 */
  .header-inner {
    width: 100%;
  }

  .nav {
    display: none;
  }

  .search-box,
  .hotline {
    display: none;
  }

  .menu-toggle {
    display: flex;
  }
}

@media (max-width: 768px) {
  .header {
    height: var(--header-height-mobile);
  }

  .logo-img {
    height: 40px;
  }

  .mobile-menu {
    top: var(--header-height-mobile);
  }

}
</style>
