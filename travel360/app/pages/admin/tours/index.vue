<script setup lang="ts">
/**
 * 旅行團管理（/admin/tours）：只讀列表（方案 §7.3）。
 * - 篩選：關鍵字（團號 / 產品編號 / 產品名，300ms 防抖）、網站分類（含「未映射」）、
 *   上架狀態、首頁推薦；排序與分頁；條件寫回 URL query（可分享 / 刷新不丟）。
 * - 重要：本頁全部字段來自老系統投影，只讀；可寫的僅在詳情的「網站營銷」頁簽。
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '行程線路管理 | 旅遊360 CMS' })

interface TourListRow {
  tourCode: string
  productNo: string | null
  name: string
  sourceName: string
  productType: string | null
  productNature: string | null
  categoryKey: string | null
  categoryName: string | null
  productStatusLabel: string | null
  auditStatusLabel: string | null
  saleStatusLabel: string | null
  operateStatusLabel: string | null
  nearestDepartDate: string | null
  nearestDepartStatusLabel: string | null
  lastUpdatedAt: string | null
  isVisible: boolean
  isFeatured: boolean
  recommendWeight: number
  badge: string | null
  hasMarketing: boolean
}

interface ListResponse {
  items: TourListRow[]
  total: number
  page: number
  pageSize: number
  categories: { key: string; name: string }[]
}

const route = useRoute()
const router = useRouter()

const items = ref<TourListRow[]>([])
const categories = ref<{ key: string; name: string }[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20
const loading = ref(false)
const errorMessage = ref('')

const q = ref('')
const categoryKey = ref('')
const visible = ref('')
const featured = ref(false)
const sort = ref('updated')

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

const MISSING = '源數據未提供'

function display(value: string | null | undefined): string {
  const s = (value ?? '').trim()
  return s || MISSING
}

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

/** 目前條件寫回 URL（用 replace 避免污染歷史） */
function syncQuery() {
  router.replace({
    query: {
      q: q.value || undefined,
      cat: categoryKey.value || undefined,
      visible: visible.value || undefined,
      featured: featured.value ? 'true' : undefined,
      sort: sort.value !== 'updated' ? sort.value : undefined,
      page: page.value > 1 ? String(page.value) : undefined
    }
  })
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    const res = await $fetch<{ data: ListResponse }>('/api/admin/tours', {
      query: {
        q: q.value || undefined,
        categoryKey: categoryKey.value || undefined,
        visible: visible.value || undefined,
        featured: featured.value ? 'true' : undefined,
        sort: sort.value,
        page: page.value,
        pageSize
      }
    })
    items.value = res.data.items
    total.value = res.data.total
    categories.value = res.data.categories
    if (page.value > totalPages.value) {
      page.value = totalPages.value
      await load()
    }
  } catch (err) {
    errorMessage.value = apiError(err, '載入行程列表失敗')
  } finally {
    loading.value = false
  }
}

function applyFilters() {
  page.value = 1
  syncQuery()
  load()
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null
watch(q, () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => applyFilters(), 300)
})

function prevPage() {
  if (page.value > 1) {
    page.value--
    syncQuery()
    load()
  }
}
function nextPage() {
  if (page.value < totalPages.value) {
    page.value++
    syncQuery()
    load()
  }
}

function fmtTime(value: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('zh-HK', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

onMounted(() => {
  // 從 URL 還原條件
  q.value = typeof route.query.q === 'string' ? route.query.q : ''
  categoryKey.value = typeof route.query.cat === 'string' ? route.query.cat : ''
  visible.value = typeof route.query.visible === 'string' ? route.query.visible : ''
  featured.value = route.query.featured === 'true'
  sort.value = typeof route.query.sort === 'string' ? route.query.sort : 'updated'
  page.value = Number(route.query.page) > 0 ? Number(route.query.page) : 1
  load()
})
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">行程線路</h1>
      <NuxtLink class="cms-btn" to="/admin/decor/global#mappings">分類映射與標籤</NuxtLink>
    </div>

    <div v-if="errorMessage" class="cms-errors">{{ errorMessage }}</div>

    <div class="cms-card">
      <div class="cms-toolbar">
        <input v-model="q" class="cms-input" type="text" placeholder="搜尋團號 / 產品編號 / 產品名稱" @keydown.enter="applyFilters" />
        <select v-model="categoryKey" class="cms-select" @change="applyFilters">
          <option value="">全部分類</option>
          <option value="__unmapped__">未映射</option>
          <option v-for="c in categories" :key="c.key" :value="c.key">{{ c.name }}</option>
        </select>
        <select v-model="visible" class="cms-select" @change="applyFilters">
          <option value="">全部上架狀態</option>
          <option value="true">已上架</option>
          <option value="false">未上架</option>
        </select>
        <label class="cms-checkbox">
          <input v-model="featured" type="checkbox" @change="applyFilters" />
          只看首頁推薦
        </label>
        <select v-model="sort" class="cms-select" @change="applyFilters">
          <option value="updated">按最後更新</option>
          <option value="recommend">按推薦權重</option>
          <option value="name">按名稱</option>
        </select>
      </div>

      <div v-if="loading" class="cms-empty">載入中…</div>
      <div v-else-if="!items.length" class="cms-empty">沒有符合條件的行程。</div>
      <div v-else class="table-wrap">
        <table class="cms-table">
          <thead>
            <tr>
              <th>團號</th>
              <th>產品編號</th>
              <th>產品名稱</th>
              <th>產品類型</th>
              <th>網站分類</th>
              <th>產品狀態</th>
              <th>審核狀態</th>
              <th>銷售狀態</th>
              <th>運營狀態</th>
              <th>最近出發</th>
              <th>最近成團</th>
              <th>最後更新</th>
              <th>網站展示</th>
              <th class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in items" :key="row.tourCode">
              <td class="col-code">
                <NuxtLink class="cms-link" :to="`/admin/tours/${encodeURIComponent(row.tourCode)}`">{{ row.tourCode }}</NuxtLink>
              </td>
              <td>{{ display(row.productNo) }}</td>
              <td>
                <span class="cell-title">{{ row.name || '（未命名）' }}</span>
                <span v-if="row.name !== row.sourceName" class="cell-sub">來源：{{ row.sourceName }}</span>
              </td>
              <td>{{ display(row.productType) }}</td>
              <td>
                <template v-if="row.categoryName">{{ row.categoryName }}</template>
                <span v-else-if="row.categoryKey"><code>{{ row.categoryKey }}</code></span>
                <span v-else class="cms-badge cms-badge--muted">未映射</span>
              </td>
              <td>{{ display(row.productStatusLabel) }}</td>
              <td>{{ display(row.auditStatusLabel) }}</td>
              <td>{{ display(row.saleStatusLabel) }}</td>
              <td>{{ display(row.operateStatusLabel) }}</td>
              <td>{{ row.nearestDepartDate || '—' }}</td>
              <td>{{ row.nearestDepartStatusLabel || '—' }}</td>
              <td class="col-time">{{ fmtTime(row.lastUpdatedAt) }}</td>
              <td>
                <span class="cms-badge" :class="row.isVisible ? 'cms-badge--published' : 'cms-badge--muted'">
                  {{ row.isVisible ? '已上架' : '未上架' }}
                </span>
                <span v-if="row.isFeatured" class="cms-badge cms-badge--draft">推薦</span>
                <span v-if="row.badge" class="cms-badge cms-badge--muted">{{ row.badge }}</span>
              </td>
              <td class="col-actions">
                <NuxtLink class="cms-btn cms-btn--sm" :to="`/admin/tours/${encodeURIComponent(row.tourCode)}`">查看</NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="total > pageSize" class="cms-pager">
        <span class="cms-pager-info">共 {{ total }} 條</span>
        <button class="cms-btn cms-btn--sm" :disabled="page <= 1" @click="prevPage">上一頁</button>
        <span>第 {{ page }} / {{ totalPages }} 頁</span>
        <button class="cms-btn cms-btn--sm" :disabled="page >= totalPages" @click="nextPage">下一頁</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cms-toolbar {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 12px;
}

.cms-toolbar .cms-input {
  max-width: 280px;
}

.cms-toolbar .cms-select {
  max-width: 160px;
}

.table-wrap {
  overflow-x: auto;
}

.col-code {
  white-space: nowrap;
}

.col-time {
  white-space: nowrap;
  font-size: 12px;
  color: #6b7280;
}

.col-actions {
  white-space: nowrap;
}

.cell-title {
  display: block;
  font-size: 13px;
  color: #111827;
}

.cell-sub {
  display: block;
  margin-top: 2px;
  font-size: 11.5px;
  color: #9ca3af;
}

.cms-badge + .cms-badge {
  margin-left: 4px;
}

code {
  padding: 2px 6px;
  font-size: 12px;
  background: #f3f4f6;
  border-radius: 4px;
}
</style>
