<script setup lang="ts">
/**
 * 內容工作台（/admin）：待我處理、我的草稿、快速前往、最近更新、最近操作。
 * 資料來源 GET /api/admin/dashboard；最近更新支援分頁（?page=）。
 */
import { ROLE_LABELS, type AdminUserInfo } from '../../../shared/cms/permissions'

definePageMeta({ layout: 'admin' })

useHead({ title: '內容工作台 | 旅遊360 CMS' })

interface Stats {
  published: number
  draft: number
  total: number
}
interface PendingTask {
  icon: string
  title: string
  sub: string
  actionLabel: string
  to: string
}
interface ContentItem {
  id: string
  type: string
  typeLabel: string
  title: string
  slug: string | null
  path: string | null
  image: string | null
  status: string
  updatedAt: string
  updatedByName: string | null
}
interface LogItem {
  id: number
  action: string
  domain: string | null
  entityId: string | null
  createdAt: string
  username: string | null
  displayName: string | null
}
interface DashboardData {
  counts: Record<string, Stats>
  pendingDrafts: number
  mediaCount: number
  mediaMissingAlt: number
  tourCount: number
  pending: PendingTask[]
  drafts: ContentItem[]
  recent: ContentItem[]
  recentTotal: number
  recentPage: number
  recentPageSize: number
  recentLogs: LogItem[]
}

const page = ref(1)

const { data: meRes } = await useFetch<{ user: AdminUserInfo }>('/api/admin/auth/me')
const { data: dashRes } = await useFetch<{ data: DashboardData }>('/api/admin/dashboard', { query: { page } })

const dash = computed(() => dashRes.value?.data)
const me = computed(() => meRes.value?.user)

const publishedTotal = computed(() => {
  if (!dash.value) return 0
  return Object.values(dash.value.counts).reduce((sum, s) => sum + s.published, 0)
})

/** 快速前往：只放目前真的存在的頁面（後台）與前台可訪問路徑 */
const quickLinks = [
  { label: '媒體庫', to: '/admin/media', icon: 'i-lucide-image', external: false },
  { label: '全局設定', to: '/admin/decor/global', icon: 'i-lucide-settings', external: false },
  { label: '檢視前台首頁', to: '/', icon: 'i-lucide-external-link', external: true },
  { label: 'Sitemap', to: '/sitemap.xml', icon: 'i-lucide-map', external: true }
]

const actionLabels: Record<string, string> = {
  'auth.login': '登入',
  'auth.logout': '登出',
  'auth.login_failed': '登入失敗',
  'content.create': '新建草稿',
  'content.save_draft': '儲存草稿',
  'content.publish': '發佈內容',
  'content.retract': '撤回內容',
  'module.create': '新建模組',
  'module.save_draft': '儲存模組草稿',
  'module.publish': '發佈模組',
  'module.retract': '撤回模組',
  'media.upload': '上傳素材',
  'media.update': '編輯素材',
  'media.delete': '刪除素材'
}

const dateTimeFmt = new Intl.DateTimeFormat('zh-HK', {
  timeZone: 'Asia/Hong_Kong',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
})
const shortFmt = new Intl.DateTimeFormat('zh-HK', {
  timeZone: 'Asia/Hong_Kong',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
})

function fmtDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : dateTimeFmt.format(d)
}

function fmtShort(value: string | Date | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : shortFmt.format(d)
}

const totalPages = computed(() =>
  Math.max(1, Math.ceil((dash.value?.recentTotal ?? 0) / (dash.value?.recentPageSize || 8)))
)

/** 分頁按鈕：頁數多時用 1 … n-1 n n+1 … last 的形式 */
const pageItems = computed<(number | 'gap')[]>(() => {
  const total = totalPages.value
  const current = page.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const items: (number | 'gap')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) items.push('gap')
  for (let i = start; i <= end; i += 1) items.push(i)
  if (end < total - 1) items.push('gap')
  items.push(total)
  return items
})

function goPage(target: number) {
  const next = Math.min(Math.max(1, target), totalPages.value)
  if (next !== page.value) page.value = next
}
</script>

<template>
  <div class="cms-page">
    <div class="cms-wb-head">
      <div>
        <h1 class="cms-wb-title">內容工作台</h1>
        <p v-if="dash" class="cms-wb-sub">
          歡迎回來，{{ me?.displayName || me?.username || '' }}（{{ me ? ROLE_LABELS[me.role] : '' }}）。
          目前有 {{ publishedTotal }} 篇已發佈內容、{{ dash.mediaCount }} 個素材、{{ dash.tourCount }} 個旅行團{{ dash.pendingDrafts ? `、${dash.pendingDrafts} 篇草稿待發佈` : '' }}。
        </p>
        <p class="cms-hint">老系統同步尚未接入（D17–D18），旅行團資料目前為演示資料。</p>
      </div>
      <div class="cms-wb-actions">
        <a class="cms-btn" href="/" target="_blank" rel="noopener">
          <UIcon name="i-lucide-external-link" />
          檢視前台
        </a>
        <NuxtLink to="/admin/media" class="cms-btn cms-btn--green">
          <UIcon name="i-lucide-plus" />
          上傳素材
        </NuxtLink>
      </div>
    </div>

    <div v-if="dash" class="cms-card">
      <div class="cms-card-head">
        <h2 class="cms-card-title">待我處理</h2>
        <span class="cms-badge cms-badge--muted">{{ dash.pending.length }} 項</span>
      </div>
      <div v-if="!dash.pending.length" class="cms-empty">目前沒有待處理事項，一切都在軌道上。</div>
      <div v-else>
        <div v-for="task in dash.pending" :key="task.title" class="cms-task">
          <span class="cms-task-icon"><UIcon :name="task.icon" /></span>
          <div class="cms-task-body">
            <div class="cms-task-title">{{ task.title }}</div>
            <div class="cms-task-sub">{{ task.sub }}</div>
          </div>
          <NuxtLink :to="task.to" class="cms-btn cms-btn--sm">{{ task.actionLabel }}</NuxtLink>
        </div>
      </div>
    </div>

    <div v-if="dash" class="cms-grid-2">
      <div class="cms-card">
        <div class="cms-card-head">
          <h2 class="cms-card-title">我的草稿</h2>
          <span v-if="dash.drafts.length" class="cms-badge cms-badge--muted">{{ dash.drafts.length }} 篇</span>
        </div>
        <div v-if="!dash.drafts.length" class="cms-empty">目前沒有草稿。</div>
        <table v-else class="cms-table cms-table--rows">
          <thead>
            <tr>
              <th>內容標題</th>
              <th>類型</th>
              <th>最後保存</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in dash.drafts" :key="item.id">
              <td>
                <div class="cms-cell-main">
                  <img v-if="item.image" class="cms-thumb" :src="item.image" :alt="item.title" loading="lazy" />
                  <span v-else class="cms-thumb cms-thumb--empty"><UIcon name="i-lucide-file-text" /></span>
                  <span>
                    <span class="cms-cell-title">{{ item.title || '（未命名）' }}</span>
                    <span class="cms-cell-path">{{ item.slug ? `/${item.slug}` : '尚未設定 slug' }}</span>
                  </span>
                </div>
              </td>
              <td>{{ item.typeLabel }}</td>
              <td>{{ fmtShort(item.updatedAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="cms-card">
        <div class="cms-card-head">
          <h2 class="cms-card-title">快速前往</h2>
        </div>
        <div class="cms-tiles">
          <NuxtLink
            v-for="link in quickLinks"
            :key="link.to"
            :to="link.to"
            class="cms-tile"
            :target="link.external ? '_blank' : undefined"
            :rel="link.external ? 'noopener' : undefined"
          >
            <UIcon :name="link.icon" class="cms-tile-icon" />
            <span>{{ link.label }}</span>
          </NuxtLink>
        </div>
      </div>
    </div>

    <div v-if="dash" class="cms-card">
      <div class="cms-card-head">
        <h2 class="cms-card-title">最近更新</h2>
      </div>
      <div v-if="!dash.recent.length" class="cms-empty">暫無內容。</div>
      <template v-else>
        <table class="cms-table cms-table--rows">
          <thead>
            <tr>
              <th>內容標題</th>
              <th>類型</th>
              <th>狀態</th>
              <th>更新人</th>
              <th>更新時間</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in dash.recent" :key="`${item.type}:${item.id}`">
              <td>
                <div class="cms-cell-main">
                  <img v-if="item.image" class="cms-thumb" :src="item.image" :alt="item.title" loading="lazy" />
                  <span v-else class="cms-thumb cms-thumb--empty"><UIcon name="i-lucide-file-text" /></span>
                  <span>
                    <span class="cms-cell-title">{{ item.title || '（未命名）' }}</span>
                    <span class="cms-cell-path">{{ item.path || (item.slug ? `/${item.slug}` : '—') }}</span>
                  </span>
                </div>
              </td>
              <td>{{ item.typeLabel }}</td>
              <td>
                <span
                  class="cms-badge"
                  :class="item.status === 'published' ? 'cms-badge--published' : 'cms-badge--draft'"
                >
                  {{ item.status === 'published' ? '已發佈' : '草稿' }}
                </span>
              </td>
              <td>{{ item.updatedByName || '系統' }}</td>
              <td>{{ fmtDateTime(item.updatedAt) }}</td>
              <td>
                <a v-if="item.path" class="cms-link" :href="item.path" target="_blank" rel="noopener">預覽</a>
                <span v-else class="cms-link--muted">—</span>
              </td>
            </tr>
          </tbody>
        </table>

        <div class="cms-pager">
          <span class="cms-pager-info">共 {{ dash.recentTotal }} 條</span>
          <button class="cms-pager-btn" :disabled="page <= 1" @click="goPage(page - 1)">‹</button>
          <template v-for="(item, index) in pageItems" :key="`${item}-${index}`">
            <span v-if="item === 'gap'" class="cms-pager-gap">…</span>
            <button
              v-else
              class="cms-pager-btn"
              :class="{ 'is-active': item === page }"
              @click="goPage(item)"
            >
              {{ item }}
            </button>
          </template>
          <button class="cms-pager-btn" :disabled="page >= totalPages" @click="goPage(page + 1)">›</button>
        </div>
      </template>
    </div>

    <div v-if="dash" class="cms-card">
      <div class="cms-card-head">
        <h2 class="cms-card-title">最近操作</h2>
      </div>
      <div v-if="!dash.recentLogs.length" class="cms-empty">暫無操作記錄。</div>
      <table v-else class="cms-table">
        <thead>
          <tr>
            <th>時間（香港）</th>
            <th>操作人</th>
            <th>動作</th>
            <th>對象</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="log in dash.recentLogs" :key="log.id">
            <td>{{ fmtDateTime(log.createdAt) }}</td>
            <td>{{ log.displayName || log.username || '系統' }}</td>
            <td>{{ actionLabels[log.action] || log.action }}</td>
            <td>{{ log.domain || '—' }}<span v-if="log.entityId" class="cms-hint"> {{ log.entityId }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
