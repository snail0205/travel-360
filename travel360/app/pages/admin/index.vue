<script setup lang="ts">
/**
 * 內容工作台（/admin）。
 *
 * 版面依設計稿（docs/t360_cms_content_workspace_desktop.html）重建。
 * 因為整份內容高度明顯超過左側固定側邊欄，故拆成兩頁、由底部分頁器切換：
 *   第 1 頁：歡迎區 + 核心指標 + 內容分析（發佈趨勢 / 內容分佈）+ SEO 健康度 + 待處理事項
 *   第 2 頁：網站與系統狀態 + 快速操作 + 最近更新
 * 分頁邏輯極簡（僅兩頁）：第 1 頁顯示「下一頁」，第 2 頁顯示「上一頁」。
 *
 * 資料來源 GET /api/admin/dashboard；「最近更新」另外用 ?page= 做表格的資料分頁。
 * 圖表交由 app/components/charts 下的 ECharts 元件渲染。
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
interface TrendPoint {
  label: string
  published: number
  updated: number
}
interface DistributionItem {
  key: string
  label: string
  count: number
}
interface SeoMetric {
  key: string
  label: string
  pct: number
  level: 'ok' | 'info' | 'warn'
}
interface StatusItem {
  key: string
  label: string
  desc: string
  state: 'ok' | 'warn' | 'idle'
  note: string
}
interface DashboardData {
  counts: Record<string, Stats>
  pendingDrafts: number
  mediaCount: number
  mediaMissingAlt: number
  tourCount: number
  lastSync: { lastSuccessAt: string | null; stale: boolean }
  trend: { '7d': TrendPoint[]; '30d': TrendPoint[]; '12m': TrendPoint[] }
  distribution: DistributionItem[]
  seo: { score: number; metrics: SeoMetric[] }
  status: StatusItem[]
  pending: PendingTask[]
  drafts: ContentItem[]
  recent: ContentItem[]
  recentTotal: number
  recentPage: number
  recentPageSize: number
}

/** 工作台分段（1 或 2），與「最近更新」表格自身的資料分頁 page 互不相干 */
const wbPage = ref<1 | 2>(1)
const page = ref(1)

const { data: meRes } = await useFetch<{ user: AdminUserInfo }>('/api/admin/auth/me')
const { data: dashRes } = await useFetch<{ data: DashboardData }>('/api/admin/dashboard', { query: { page } })

const dash = computed(() => dashRes.value?.data)
const me = computed(() => meRes.value?.user)

const totalContent = computed(() =>
  Object.values(dash.value?.counts ?? {}).reduce((sum, stat) => sum + stat.total, 0)
)
const publishedTotal = computed(() =>
  Object.values(dash.value?.counts ?? {}).reduce((sum, stat) => sum + stat.published, 0)
)
const draftTotal = computed(() =>
  Object.values(dash.value?.counts ?? {}).reduce((sum, stat) => sum + stat.draft, 0)
)
const publishedPct = computed(() =>
  totalContent.value ? Math.round((publishedTotal.value / totalContent.value) * 100) : 0
)

/** 核心指標（數值全部取自 dashboard 接口，不做任何前端模擬） */
const kpis = computed(() => {
  const data = dash.value
  if (!data) return []
  return [
    {
      key: 'total',
      label: '內容總數',
      value: totalContent.value,
      icon: 'i-lucide-files',
      note: '草稿與已發佈內容合計',
      pill: null as string | null,
      tone: 'brand' as const
    },
    {
      key: 'published',
      label: '已發佈內容',
      value: publishedTotal.value,
      icon: 'i-lucide-file-check-2',
      note: '前台可直接訪問',
      pill: `${publishedPct.value}%`,
      tone: 'brand' as const
    },
    {
      key: 'draft',
      label: '草稿內容',
      value: draftTotal.value,
      icon: 'i-lucide-file-pen',
      note: '尚未發佈的版本',
      pill: draftTotal.value ? '待發佈' : '已清空',
      tone: 'neutral' as const
    },
    {
      key: 'media',
      label: '媒體素材',
      value: data.mediaCount,
      icon: 'i-lucide-image',
      note: data.mediaMissingAlt ? `${data.mediaMissingAlt} 個缺少替代文字` : '替代文字已補齊',
      pill: data.mediaMissingAlt ? '需補充' : '完整',
      tone: data.mediaMissingAlt ? ('warn' as const) : ('brand' as const)
    },
    {
      key: 'pending',
      label: '待處理事項',
      value: data.pending.length,
      icon: 'i-lucide-alert-circle',
      note: '需要人工確認的項目',
      pill: data.pending.length ? '待處理' : '已清空',
      tone: data.pending.length ? ('warn' as const) : ('brand' as const)
    }
  ]
})

/** 快速操作：全部指向後台／前台真實存在的路徑 */
const quickActions = [
  { label: '新建內容', to: '/admin/content/pages', icon: 'i-lucide-file-plus-2', external: false },
  { label: '上傳素材', to: '/admin/media', icon: 'i-lucide-upload', external: false },
  { label: '首頁', to: '/admin/decor/home', icon: 'i-lucide-layout-template', external: false },
  { label: 'SEO 設置', to: '/admin/system/seo/overview', icon: 'i-lucide-search-check', external: false },
  { label: '檢視 Sitemap', to: '/sitemap.xml', icon: 'i-lucide-network', external: true },
  { label: '同步中心', to: '/admin/system/sync', icon: 'i-lucide-refresh-cw', external: false }
]

const dateTimeFmt = new Intl.DateTimeFormat('zh-HK', {
  timeZone: 'Asia/Hong_Kong',
  year: 'numeric',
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
  <div class="cms-page cms-page--wb">
    <!-- ===================== 第 1 頁 ===================== -->
    <template v-if="wbPage === 1">
      <div class="cms-wb-head">
        <div>
          <h1 class="cms-wb-title">內容工作台</h1>
          <p v-if="dash" class="cms-wb-sub">
            歡迎回來，{{ me?.displayName || me?.username || '' }}（{{ me ? ROLE_LABELS[me.role] : '' }}）。
            目前有 {{ publishedTotal }} 篇已發佈內容、{{ dash.mediaCount }} 個素材、{{ dash.tourCount }} 個旅行團{{
              dash.pendingDrafts ? `、${dash.pendingDrafts} 篇草稿待發佈` : ''
            }}。
          </p>
        </div>
        <div class="cms-wb-actions">
          <a class="cms-btn" href="/" target="_blank" rel="noopener">
            <UIcon name="i-lucide-external-link" />
            檢視前台
          </a>
          <NuxtLink to="/admin/media" class="cms-btn cms-btn--green">
            <UIcon name="i-lucide-upload" />
            上傳素材
          </NuxtLink>
        </div>
      </div>

      <!-- 核心指標 -->
      <section v-if="dash" class="cms-kpi-row" aria-label="核心指標">
        <article v-for="kpi in kpis" :key="kpi.key" class="cms-kpi">
          <header class="cms-kpi-head">
            <span class="cms-kpi-label">{{ kpi.label }}</span>
            <span class="cms-kpi-icon" :class="{ 'is-warn': kpi.tone === 'warn', 'is-neutral': kpi.tone === 'neutral' }">
              <UIcon :name="kpi.icon" />
            </span>
          </header>
          <div class="cms-kpi-foot">
            <span class="cms-kpi-value">{{ kpi.value }}</span>
            <span v-if="kpi.pill" class="cms-pill" :class="{ 'is-warn': kpi.tone === 'warn' }">{{ kpi.pill }}</span>
          </div>
          <p class="cms-kpi-note">{{ kpi.note }}</p>
        </article>
      </section>

      <!-- 內容分析 -->
      <section v-if="dash" class="cms-wb-grid" aria-label="內容分析">
        <article class="cms-card cms-span-7">
          <div class="cms-card-head">
            <div>
              <h2 class="cms-card-title">內容發佈趨勢</h2>
              <p class="cms-card-sub">各內容實體的發佈與更新活動。</p>
            </div>
          </div>
          <TrendChart :series="dash.trend" />
        </article>

        <article class="cms-card cms-span-5">
          <div class="cms-card-head">
            <div>
              <h2 class="cms-card-title">內容分佈</h2>
              <p class="cms-card-sub">依內容類型統計的佔比。</p>
            </div>
          </div>
          <DistributionChart :items="dash.distribution" />
        </article>
      </section>

      <!-- SEO 健康度 + 待處理事項 -->
      <section v-if="dash" class="cms-wb-grid" aria-label="SEO 健康度與待處理事項">
        <article class="cms-card cms-span-7">
          <div class="cms-card-head">
            <div>
              <h2 class="cms-card-title">SEO 健康度</h2>
              <p class="cms-card-sub">依頁面、目的地專題與旅遊攻略的實際欄位完成度統計。</p>
            </div>
            <span class="cms-seo-score">
              <UIcon name="i-lucide-shield-check" />
              {{ dash.seo.score }}% 完成
            </span>
          </div>
          <div class="cms-seo-grid">
            <div v-for="metric in dash.seo.metrics" :key="metric.key" class="cms-seo-item">
              <div class="cms-seo-top">
                <span class="cms-legend-item">
                  <UIcon
                    :name="metric.level === 'warn' ? 'i-lucide-alert-triangle' : 'i-lucide-check-circle-2'"
                    :class="metric.level === 'warn' ? 'cms-ico-warn' : 'cms-ico-ok'"
                  />
                  {{ metric.label }}
                </span>
                <span class="cms-seo-pct" :class="{ 'is-warn': metric.level === 'warn' }">{{ metric.pct }}%</span>
              </div>
              <div class="cms-bar">
                <span :class="{ 'is-warn': metric.level === 'warn' }" :style="{ width: `${metric.pct}%` }" />
              </div>
            </div>
          </div>
        </article>

        <article class="cms-card cms-span-5">
          <div class="cms-card-head">
            <div>
              <h2 class="cms-card-title">待處理事項</h2>
              <p class="cms-card-sub">需要人工確認的內容與設定問題。</p>
            </div>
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
        </article>
      </section>
    </template>

    <!-- ===================== 第 2 頁 ===================== -->
    <template v-else>
      <div class="cms-wb-head">
        <div>
          <h1 class="cms-wb-title">系統狀態與操作</h1>
          <p class="cms-wb-sub">網站運行狀態、常用快捷操作與最近更新的內容記錄。</p>
        </div>
      </div>

      <section v-if="dash" class="cms-wb-grid" aria-label="系統狀態與快速操作">
        <article class="cms-card cms-span-7">
          <div class="cms-card-head">
            <div>
              <h2 class="cms-card-title">網站與系統狀態</h2>
              <p class="cms-card-sub">前台、API、同步與 Sitemap 的即時狀態。</p>
            </div>
            <NuxtLink to="/admin/system/logs" class="cms-btn cms-btn--sm">
              <UIcon name="i-lucide-scroll-text" />
              檢視系統日誌
            </NuxtLink>
          </div>
          <div class="cms-status-grid">
            <div v-for="item in dash.status" :key="item.key" class="cms-status">
              <div class="cms-status-main">
                <span class="cms-status-icon" :class="`is-${item.state}`">
                  <UIcon name="i-lucide-activity" />
                </span>
                <div>
                  <div class="cms-status-title">{{ item.label }}</div>
                  <div class="cms-status-desc">{{ item.desc }}</div>
                  <div class="cms-status-note">{{ item.note }}</div>
                </div>
              </div>
              <span class="cms-status-badge" :class="`is-${item.state}`">
                <i class="cms-status-dot" />
                {{ item.state === 'ok' ? '正常' : item.state === 'warn' ? '需注意' : '未接入' }}
              </span>
            </div>
          </div>
        </article>

        <article class="cms-card cms-span-5">
          <div class="cms-card-head">
            <div>
              <h2 class="cms-card-title">快速操作</h2>
              <p class="cms-card-sub">直接前往常用的編輯與站點操作。</p>
            </div>
          </div>
          <div class="cms-tiles">
            <NuxtLink
              v-for="action in quickActions"
              :key="action.to"
              :to="action.to"
              class="cms-tile cms-tile--row"
              :target="action.external ? '_blank' : undefined"
              :rel="action.external ? 'noopener' : undefined"
            >
              <UIcon :name="action.icon" class="cms-tile-icon" />
              <span>{{ action.label }}</span>
            </NuxtLink>
          </div>
        </article>
      </section>

      <article v-if="dash" class="cms-card">
        <div class="cms-card-head">
          <div>
            <h2 class="cms-card-title">最近更新</h2>
            <p class="cms-card-sub">追蹤最近的內容變更與發佈活動。</p>
          </div>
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
            <span class="cms-pager-info">第 {{ page }} / {{ totalPages }} 頁，共 {{ dash.recentTotal }} 條</span>
            <button class="cms-pager-btn" :disabled="page <= 1" @click="goPage(page - 1)">‹</button>
            <template v-for="(item, index) in pageItems" :key="`${item}-${index}`">
              <span v-if="item === 'gap'" class="cms-pager-gap">…</span>
              <button v-else class="cms-pager-btn" :class="{ 'is-active': item === page }" @click="goPage(item)">
                {{ item }}
              </button>
            </template>
            <button class="cms-pager-btn" :disabled="page >= totalPages" @click="goPage(page + 1)">›</button>
          </div>
        </template>
      </article>
    </template>

    <!-- ===================== 內容分頁器（僅兩頁） ===================== -->
    <div class="cms-wb-pager">
      <span class="cms-wb-pager-info">
        第 {{ wbPage }} 頁，共 2 頁
        <span class="cms-wb-pager-hint">{{
          wbPage === 1 ? '核心指標與內容分析' : '系統狀態、快捷操作與最近更新'
        }}</span>
      </span>
      <span class="cms-wb-dots" aria-hidden="true">
        <i class="cms-wb-dot" :class="{ 'is-active': wbPage === 1 }" />
        <i class="cms-wb-dot" :class="{ 'is-active': wbPage === 2 }" />
      </span>
      <!-- 僅兩頁：第 1 頁顯示「下一頁」，第 2 頁顯示「上一頁」 -->
      <button v-if="wbPage === 1" class="cms-btn cms-btn--primary" type="button" @click="wbPage = 2">
        下一頁
        <UIcon name="i-lucide-chevron-right" />
      </button>
      <button v-else class="cms-btn" type="button" @click="wbPage = 1">
        <UIcon name="i-lucide-chevron-left" />
        上一頁
      </button>
    </div>
  </div>
</template>
