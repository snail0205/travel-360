<script setup lang="ts">
/**
 * 後台外殼：左側分組導航 + 頂欄（麵包屑 / 快速搜尋 / 帳號）+ 內容區。
 * - 導航只列出目前實際存在的頁面（見 navGroups），不產生假連結。
 * - 進入任意 /admin 頁面時檢查登入態，未登入跳回登入頁。
 * - 所有後台頁面一律 noindex，避免被搜尋引擎收錄。
 */
import '~/assets/styles/admin-fonts.css'
import '~/assets/styles/admin.css'
import { ROLE_LABELS, type AdminUserInfo } from '../../shared/cms/permissions'

interface NavChild {
  label: string
  to: string
}
interface NavItem {
  label: string
  to: string
  icon: string
  /** 有 children 的項目會渲染成可展開的次級選單（例如「SEO / GEO 設置」）。 */
  children?: NavChild[]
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
      { label: '通常頁管理', to: '/admin/content/pages', icon: 'i-lucide-file-text' }
    ]
  },
  {
    label: '網站',
    items: [
      { label: '首頁', to: '/admin/decor/home', icon: 'i-lucide-layout-template' },
      { label: '導航菜單', to: '/admin/decor/nav', icon: 'i-lucide-panel-top' },
      { label: '頁腳', to: '/admin/decor/footer', icon: 'i-lucide-align-end-horizontal' },
      { label: '全局設定', to: '/admin/decor/global', icon: 'i-lucide-settings' },
      { label: '媒體庫', to: '/admin/media', icon: 'i-lucide-image' }
    ]
  },
  {
    label: '設置',
    items: [
      {
        label: '同步中心',
        to: '/admin/system/sync',
        icon: 'i-lucide-refresh-cw',
        children: [
          { label: '同步總覽', to: '/admin/system/sync/overview' },
          { label: '系統連接', to: '/admin/system/sync/connections' },
          { label: '數據同步', to: '/admin/system/sync/data-sync' },
          { label: '數據映射', to: '/admin/system/sync/mapping' },
          { label: '同步任務', to: '/admin/system/sync/tasks' },
          { label: '同步日誌', to: '/admin/system/sync/logs' },
          { label: '異常與衝突', to: '/admin/system/sync/errors' },
          { label: '同步設置', to: '/admin/system/sync/settings' }
        ]
      },
      {
        label: 'SEO / GEO 設置',
        to: '/admin/system/seo',
        icon: 'i-lucide-search-check',
        children: [
          { label: '總覽與體檢', to: '/admin/system/seo/overview' },
          { label: '基礎與 SERP 呈現', to: '/admin/system/seo/serp-basics' },
          { label: '內容與實體規則', to: '/admin/system/seo/content-entities' },
          { label: '結構化與 GEO 源', to: '/admin/system/seo/schema-geo' },
          { label: '抓取與引用監測', to: '/admin/system/seo/crawling-geo' },
          { label: '問題審計', to: '/admin/system/seo/audit' },
          { label: 'Sitemap 與 301', to: '/admin/system/redirects' }
        ]
      },
      { label: 'WhatsApp 諮詢按鈕', to: '/admin/system/whatsapp', icon: 'i-lucide-message-circle' },
      { label: '帳號安全', to: '/admin/system/security', icon: 'i-lucide-shield-check' },
      { label: '帳號與角色', to: '/admin/system/users', icon: 'i-lucide-users' },
      { label: '操作日誌', to: '/admin/system/logs', icon: 'i-lucide-scroll-text' }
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

// ---------------------------------------------------------------------------
// 修改本人密碼（需求文檔 §7.1；PATCH /api/admin/auth/password）
// ---------------------------------------------------------------------------
const passwordOpen = ref(false)
const passwordBusy = ref(false)
const passwordError = ref('')
const passwordOk = ref('')
const pwForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
})

function openPassword() {
  pwForm.currentPassword = ''
  pwForm.newPassword = ''
  pwForm.confirmPassword = ''
  passwordError.value = ''
  passwordOk.value = ''
  passwordOpen.value = true
}

function closePassword() {
  if (passwordBusy.value) return
  passwordOpen.value = false
}

async function submitPassword() {
  passwordError.value = ''
  passwordOk.value = ''
  if (!pwForm.currentPassword) {
    passwordError.value = '請輸入原密碼'
    return
  }
  if (pwForm.newPassword.length < 8) {
    passwordError.value = '新密碼至少 8 位'
    return
  }
  if (pwForm.newPassword !== pwForm.confirmPassword) {
    passwordError.value = '兩次輸入的新密碼不一致'
    return
  }
  passwordBusy.value = true
  try {
    await $fetch('/api/admin/auth/password', {
      method: 'PATCH',
      body: { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }
    })
    passwordOk.value = '密碼已更新，其他裝置的登入已失效'
    pwForm.currentPassword = ''
    pwForm.newPassword = ''
    pwForm.confirmPassword = ''
  } catch (err) {
    const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
    passwordError.value = data?.error?.message || data?.message || '修改密碼失敗'
  } finally {
    passwordBusy.value = false
  }
}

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
 * 目前高亮的導航項：取「最長匹配」的路徑（含二級子項）。
 * 因為 /admin/system/seo 是 /admin/system/seo/overview 的前綴，若只做前綴匹配會同時亮兩項。
 */
const activeTo = computed(() => {
  let best = ''
  for (const group of navGroups) {
    for (const item of group.items) {
      const targets = [item.to, ...(item.children?.map(child => child.to) ?? [])]
      for (const target of targets) {
        const matched =
          target === '/admin'
            ? route.path === '/admin'
            : route.path === target || route.path.startsWith(`${target}/`)
        if (matched && target.length > best.length) best = target
      }
    }
  }
  return best
})

function isActive(to: string): boolean {
  return activeTo.value === to
}

/** 分組本身是否高亮：任一子項處於激活狀態。 */
function isGroupActive(item: NavItem): boolean {
  return !!item.children?.some(child => isActive(child.to))
}

/** 可展開分組的展開狀態（預設展開，可手動收合）。 */
const openGroups = ref<string[]>(['/admin/system/seo'])

/** 進入含二級選單的頁面時，自動展開對應分組（例如直接開 /admin/system/sync/overview）。 */
watch(
  activeTo,
  (to) => {
    if (!to) return
    for (const group of navGroups) {
      for (const item of group.items) {
        if (item.children?.some(child => child.to === to) && !openGroups.value.includes(item.to)) {
          openGroups.value = [...openGroups.value, item.to]
        }
      }
    }
  },
  { immediate: true }
)

function isExpanded(item: NavItem): boolean {
  return openGroups.value.includes(item.to)
}

function toggleGroup(item: NavItem) {
  const next = [...openGroups.value]
  const index = next.indexOf(item.to)
  if (index >= 0) next.splice(index, 1)
  else next.push(item.to)
  openGroups.value = next
}

const crumb = computed(() => {
  for (const group of navGroups) {
    for (const item of group.items) {
      if (item.to === activeTo.value) return { group: group.label, item: item.label }
      const child = item.children?.find(entry => entry.to === activeTo.value)
      if (child) return { group: group.label, item: child.label }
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
          <template v-for="item in group.items" :key="item.to">
            <button
              v-if="item.children"
              type="button"
              class="cms-nav-link cms-nav-link--group"
              :class="{ 'is-active': isGroupActive(item), 'is-open': isExpanded(item) }"
              :aria-expanded="isExpanded(item)"
              @click="toggleGroup(item)"
            >
              <UIcon :name="item.icon" class="cms-nav-icon" />
              <span>{{ item.label }}</span>
              <UIcon name="i-lucide-chevron-down" class="cms-nav-chevron" />
            </button>
            <NuxtLink
              v-else
              :to="item.to"
              class="cms-nav-link"
              :class="{ 'is-active': isActive(item.to) }"
            >
              <UIcon :name="item.icon" class="cms-nav-icon" />
              <span>{{ item.label }}</span>
            </NuxtLink>

            <div v-if="item.children && isExpanded(item)" class="cms-subnav">
              <NuxtLink
                v-for="child in item.children"
                :key="child.to"
                :to="child.to"
                class="cms-subnav-link"
                :class="{ 'is-active': isActive(child.to) }"
              >
                {{ child.label }}
              </NuxtLink>
            </div>
          </template>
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
          <button class="cms-btn cms-btn--sm" @click="openPassword">修改密碼</button>
          <button class="cms-btn cms-btn--sm" :disabled="loggingOut" @click="handleLogout">登出</button>
        </div>
      </header>

      <main class="cms-content">
        <slot />
      </main>
    </div>

    <!-- 修改本人密碼彈窗 -->
    <div v-if="passwordOpen" class="pwd-mask" @click.self="closePassword">
      <div class="pwd-dialog" role="dialog" aria-modal="true" aria-label="修改本人密碼">
        <h2 class="pwd-dialog__title">修改本人密碼</h2>
        <div v-if="passwordError" class="cms-errors">{{ passwordError }}</div>
        <div v-if="passwordOk" class="cms-alert cms-alert--ok">{{ passwordOk }}</div>
        <div class="cms-field">
          <label class="cms-label">原密碼</label>
          <input
            v-model="pwForm.currentPassword"
            class="cms-input"
            type="password"
            autocomplete="current-password"
            maxlength="200"
          />
        </div>
        <div class="cms-field">
          <label class="cms-label">新密碼</label>
          <input
            v-model="pwForm.newPassword"
            class="cms-input"
            type="password"
            autocomplete="new-password"
            maxlength="200"
          />
          <div class="cms-hint">至少 8 位；修改後其他裝置的登入會失效，當前頁面保持登入。</div>
        </div>
        <div class="cms-field">
          <label class="cms-label">確認新密碼</label>
          <input
            v-model="pwForm.confirmPassword"
            class="cms-input"
            type="password"
            autocomplete="new-password"
            maxlength="200"
          />
        </div>
        <div class="pwd-dialog__btns">
          <button class="cms-btn cms-btn--primary" :disabled="passwordBusy" @click="submitPassword">
            {{ passwordBusy ? '送出中…' : '確認修改' }}
          </button>
          <button class="cms-btn" :disabled="passwordBusy" @click="closePassword">關閉</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pwd-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(3px);
}

.pwd-dialog {
  width: 400px;
  max-width: 92vw;
  max-height: 90vh;
  overflow-y: auto;
  padding: 24px;
  background: #fff;
  border: 1px solid #e7ebf0;
  border-radius: 14px;
  box-shadow: 0 2px 6px rgba(16, 24, 40, 0.06), 0 30px 70px rgba(15, 23, 42, 0.28);
}

.pwd-dialog__title {
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 700;
  color: #111827;
}

.pwd-dialog__btns {
  display: flex;
  gap: 10px;
  margin-top: 6px;
}
</style>
