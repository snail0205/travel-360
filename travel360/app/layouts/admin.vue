<script setup lang="ts">
/**
 * 後台外殼：左側分組導航 + 頂欄（麵包屑 / 快速搜尋 / 帳號）+ 內容區。
 * - 導航只列出目前實際存在的頁面（見 navGroups），不產生假連結。
 * - 進入任意 /admin 頁面時檢查登入態，未登入跳回登入頁。
 * - 所有後台頁面一律 noindex，避免被搜尋引擎收錄。
 */
import '~/assets/styles/admin.css'
import { ROLE_LABELS, type AdminUserInfo } from '../../shared/cms/permissions'

interface NavItem {
  label: string
  to: string
  icon: string
}
interface NavGroup {
  label: string
  items: NavItem[]
}

/** 側邊欄分組（與 docs/CMS技术方案.md §3 的資訊架構一致） */
const navGroups: NavGroup[] = [
  {
    label: '概覽',
    items: [{ label: '內容工作台', to: '/admin', icon: 'i-lucide-layout-grid' }]
  },
  {
    label: '內容',
    items: [
      { label: '目的地專題', to: '/admin/content/destinations', icon: 'i-lucide-map-pin' },
      { label: '行程線路', to: '/admin/tours', icon: 'i-lucide-route' },
      { label: '旅遊攻略', to: '/admin/content/guides', icon: 'i-lucide-book-open' },
      { label: '常見問題', to: '/admin/content/faq-groups', icon: 'i-lucide-circle-help' },
      { label: '分行管理', to: '/admin/content/branches', icon: 'i-lucide-building-2' },
      { label: '頁面管理', to: '/admin/content/pages', icon: 'i-lucide-file-text' }
    ]
  },
  {
    label: '網站',
    items: [
      { label: '首頁裝修', to: '/admin/decor/home', icon: 'i-lucide-layout-template' },
      { label: '首頁 Banner', to: '/admin/decor/banners', icon: 'i-lucide-gallery-horizontal-end' },
      { label: '導航菜單', to: '/admin/decor/nav', icon: 'i-lucide-panel-top' },
      { label: '頁腳', to: '/admin/decor/footer', icon: 'i-lucide-align-end-horizontal' },
      { label: '全局設定', to: '/admin/decor/global', icon: 'i-lucide-settings' },
      { label: '媒體庫', to: '/admin/media', icon: 'i-lucide-image' }
    ]
  },
  {
    label: '設置',
    items: [
      { label: 'SEO 設置', to: '/admin/system/seo', icon: 'i-lucide-search' },
      { label: 'Sitemap 與 301', to: '/admin/system/redirects', icon: 'i-lucide-signpost' },
      { label: 'WhatsApp 諮詢按鈕', to: '/admin/system/whatsapp', icon: 'i-lucide-message-circle' }
    ]
  }
]

/** 搜尋結果的類型名稱（僅供頂欄下拉顯示；服務端 domains.ts 為權威來源） */
const TYPE_LABELS: Record<string, string> = {
  pages: '頁面',
  destinations: '目的地專題',
  guides: '旅遊攻略',
  'faq-groups': 'FAQ 分組',
  branches: '分行',
  banners: 'Banner'
}
const SEARCH_TYPES = ['destinations', 'guides', 'pages', 'faq-groups', 'branches', 'banners'] as const

const route = useRoute()
const user = ref<AdminUserInfo | null>(null)
const loggingOut = ref(false)

useHead({
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

onMounted(async () => {
  try {
    const res = await $fetch<{ user: AdminUserInfo }>('/api/admin/auth/me')
    user.value = res.user
  } catch {
    await navigateTo('/admin/login')
  }
})

async function handleLogout() {
  loggingOut.value = true
  try {
    await $fetch('/api/admin/auth/logout', { method: 'POST' })
  } catch {
    // 會話可能已經過期，忽略錯誤直接回登入頁
  } finally {
    loggingOut.value = false
    await navigateTo('/admin/login')
  }
}

/**
 * 目前高亮的導航項：取「最長匹配」的那一項。
 * 因為 /admin/decor 是 /admin/decor/global 的前綴，若只做前綴匹配會同時亮兩項。
 */
const activeTo = computed(() => {
  let best = ''
  for (const group of navGroups) {
    for (const item of group.items) {
      const matched =
        item.to === '/admin'
          ? route.path === '/admin'
          : route.path === item.to || route.path.startsWith(`${item.to}/`)
      if (matched && item.to.length > best.length) best = item.to
    }
  }
  return best
})

function isActive(item: NavItem): boolean {
  return activeTo.value === item.to
}

const crumb = computed(() => {
  for (const group of navGroups) {
    for (const item of group.items) {
      if (item.to === activeTo.value) return { group: group.label, item: item.label }
    }
  }
  return { group: '後台', item: route.path.replace(/^\/admin\/?/, '') || '工作台' }
})

const initials = computed(() => {
  const name = user.value?.displayName || user.value?.username || ''
  return name ? name.slice(0, 2).toUpperCase() : '—'
})

// ---------------------------------------------------------------------------
// 頂欄快速搜尋：對 6 類內容實體並行查詢標題 / slug，命中已發佈內容可直接開前台頁面
// ---------------------------------------------------------------------------

interface SearchHit {
  key: string
  title: string
  status: string
  path: string | null
  type: string
}

const searchBox = ref<HTMLElement | null>(null)
const searchQ = ref('')
const searchOpen = ref(false)
const searching = ref(false)
const hits = ref<SearchHit[]>([])
let searchTimer: ReturnType<typeof setTimeout> | undefined

const showPanel = computed(() => searchOpen.value && searchQ.value.trim().length >= 2)

watch(searchQ, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  const keyword = value.trim()
  if (keyword.length < 2) {
    hits.value = []
    searching.value = false
    return
  }
  searching.value = true
  searchTimer = setTimeout(() => {
    void runSearch(keyword)
  }, 250)
})

async function runSearch(keyword: string) {
  const settled = await Promise.all(
    SEARCH_TYPES.map(type =>
      $fetch<{ data: { items: { id: string; title: string; status: string; path: string | null }[] } }>(
        `/api/admin/entities/${type}`,
        { query: { q: keyword, pageSize: 5 } }
      ).catch(() => null)
    )
  )
  const out: SearchHit[] = []
  settled.forEach((res, index) => {
    if (!res) return
    const type: string = SEARCH_TYPES[index] ?? ''
    for (const item of res.data.items) {
      out.push({
        key: `${type}:${item.id}`,
        title: item.title || '（未命名）',
        status: item.status,
        path: item.path,
        type
      })
    }
  })
  // 已發佈的排前面，方便快速跳到前台確認
  out.sort((a, b) => Number(b.status === 'published') - Number(a.status === 'published'))
  hits.value = out.slice(0, 8)
  searching.value = false
}

function onHitClick(hit: SearchHit, event: MouseEvent) {
  if (!hit.path) {
    event.preventDefault()
    return
  }
  searchOpen.value = false
}

function onDocumentPointerDown(event: MouseEvent) {
  if (!searchOpen.value) return
  const el = searchBox.value
  if (el && !el.contains(event.target as Node)) searchOpen.value = false
}

function onDocumentKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    searchOpen.value = true
    const input = searchBox.value?.querySelector('input')
    input?.focus()
  }
}

onMounted(() => {
  document.addEventListener('mousedown', onDocumentPointerDown)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
  document.removeEventListener('mousedown', onDocumentPointerDown)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <div class="cms-shell">
    <aside class="cms-sidebar">
      <div class="cms-brand">
        <img class="cms-brand-logo" src="/images/travel-360-logo.webp" alt="旅遊360" />
        <span>
          <span class="cms-brand-name">T360</span>
          <span class="cms-brand-sub">內容管理後台</span>
        </span>
      </div>
      <nav class="cms-nav" aria-label="後台導航">
        <div v-for="group in navGroups" :key="group.label" class="cms-nav-group">
          <div class="cms-nav-group-title">{{ group.label }}</div>
          <NuxtLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="cms-nav-link"
            :class="{ 'is-active': isActive(item) }"
          >
            <UIcon :name="item.icon" class="cms-nav-icon" />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </div>
      </nav>
    </aside>

    <div class="cms-body">
      <header class="cms-topbar">
        <div class="cms-crumb">
          <span>{{ crumb.group }}</span>
          <UIcon name="i-lucide-chevron-right" />
          <span class="cms-crumb-current">{{ crumb.item }}</span>
        </div>

        <div class="cms-topbar-right">
          <div ref="searchBox" class="cms-search">
            <UIcon name="i-lucide-search" class="cms-search-icon" />
            <input
              v-model="searchQ"
              class="cms-search-input"
              type="text"
              placeholder="搜尋內容、頁面…"
              aria-label="搜尋內容"
              @focus="searchOpen = true"
              @keydown.esc="searchOpen = false"
            />
            <span class="cms-search-kbd">⌘K</span>

            <div v-if="showPanel" class="cms-search-panel">
              <div v-if="searching" class="cms-search-empty">搜尋中…</div>
              <template v-else-if="hits.length">
                <a
                  v-for="hit in hits"
                  :key="hit.key"
                  class="cms-search-item"
                  :class="{ 'is-disabled': !hit.path }"
                  :href="hit.path || undefined"
                  :target="hit.path ? '_blank' : undefined"
                  rel="noopener"
                  @click="onHitClick(hit, $event)"
                >
                  <div class="cms-search-title">{{ hit.title }}</div>
                  <div class="cms-search-meta">
                    {{ TYPE_LABELS[hit.type] || hit.type }} ·
                    {{ hit.status === 'published' ? '已發佈' : '草稿' }}
                    <template v-if="hit.path"> · {{ hit.path }}</template>
                  </div>
                </a>
              </template>
              <div v-else class="cms-search-empty">沒有符合的內容</div>
            </div>
          </div>

          <div v-if="user" class="cms-user">
            <span class="cms-avatar">{{ initials }}</span>
            <span>
              <span class="cms-user-name">{{ user.displayName || user.username }}</span>
              <span class="cms-user-role">{{ ROLE_LABELS[user.role] }}</span>
            </span>
          </div>
          <button class="cms-btn cms-btn--sm" :disabled="loggingOut" @click="handleLogout">登出</button>
        </div>
      </header>

      <main class="cms-content">
        <slot />
      </main>
    </div>
  </div>
</template>
