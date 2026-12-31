<script setup lang="ts">
/**
 * 目的地專題管理（/admin/content/destinations）：目的地列表。
 * - 列表：關鍵字 + 狀態篩選、分頁；名稱（含對外路徑）/ 分類 / 狀態 / 最近更新 / 操作
 * - 新增：填 slug、名稱與分類，建立骨架草稿後跳轉編輯器
 * - 編輯：進入 /admin/content/destinations/[id]（內容 / 行程關聯 / 保存草稿 / 發佈 / 撤回 / 刪除）
 */
import {
  DESTINATION_CATEGORIES,
  createDestinationDoc,
  destinationCategoryLabel,
  type DestinationCategory
} from '~~/shared/cms/destinations'

definePageMeta({ layout: 'admin' })
useHead({ title: '目的地專題管理 | 旅遊360 CMS' })

interface DestinationListItem {
  id: string
  title: string
  slug: string | null
  category: string | null
  status: string
  version: number
  path: string | null
  updatedAt: string
  publishedAt: string | null
}

interface FieldIssue {
  level: string
  field: string
  message: string
}

const items = ref<DestinationListItem[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20
const q = ref('')
const statusFilter = ref('')
const loading = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const message = ref('')
const busy = ref(false)

const showForm = ref(false)
const form = reactive({
  slug: '',
  name: '',
  category: 'guangdong' as DestinationCategory
})

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

function statusLabel(value: string): string {
  return value === 'published' ? '已發佈' : '草稿'
}

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}
function extractIssues(err: unknown): FieldIssue[] {
  const data = (err as { data?: { error?: { fields?: FieldIssue[] } } })?.data
  return Array.isArray(data?.error?.fields) ? data!.error!.fields! : []
}
function clearNotices() {
  errorMessage.value = ''
  fieldIssues.value = []
  message.value = ''
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: { items: DestinationListItem[]; total: number } }>(
      '/api/admin/entities/destinations',
      {
        query: {
          q: q.value || undefined,
          status: statusFilter.value || undefined,
          page: page.value,
          pageSize
        }
      }
    )
    items.value = res.data.items
    total.value = res.data.total
    if (page.value > totalPages.value) {
      page.value = totalPages.value
      await load()
    }
  } catch (err) {
    errorMessage.value = apiError(err, '載入目的地失敗')
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  load()
}

/** 關鍵字即時篩選：輸入停頓後才請求，避免逐鍵打服務端 */
let searchTimer: ReturnType<typeof setTimeout> | null = null
function onSearchInput() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(search, 250)
}
onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

function prevPage() {
  if (page.value > 1) {
    page.value--
    load()
  }
}

function nextPage() {
  if (page.value < totalPages.value) {
    page.value++
    load()
  }
}

function openCreate() {
  clearNotices()
  form.slug = ''
  form.name = ''
  form.category = 'guangdong'
  showForm.value = true
}

function closeForm() {
  showForm.value = false
}

async function submit() {
  busy.value = true
  clearNotices()
  const slug = form.slug.trim()
  const doc = createDestinationDoc(slug)
  doc.name = form.name.trim()
  doc.category = form.category
  try {
    const res = await $fetch<{ data: { id: string } }>('/api/admin/entities/destinations', {
      method: 'POST',
      body: { draft: doc }
    })
    closeForm()
    await navigateTo(`/admin/content/destinations/${res.data.id}`)
  } catch (err) {
    errorMessage.value = apiError(err, '新增失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function remove(item: DestinationListItem) {
  if (!window.confirm(`確定刪除目的地「${item.title || item.slug || item.id}」？此操作不可還原。`)) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/destinations/${item.id}`, { method: 'DELETE' })
    message.value = '目的地已刪除'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
  } finally {
    busy.value = false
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

onMounted(load)
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">目的地專題</h1>
      <button class="cms-btn cms-btn--primary" :disabled="busy" @click="openCreate">
        <UIcon name="i-lucide-plus" />
        <span>新增目的地</span>
      </button>
    </div>

    <div v-if="errorMessage" class="cms-errors">
      {{ errorMessage }}
      <ul v-if="fieldIssues.length">
        <li v-for="(issue, i) in fieldIssues" :key="i">
          <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
        </li>
      </ul>
    </div>
    <div v-if="message" class="cms-alert cms-alert--ok">{{ message }}</div>

    <!-- 新增表單 -->
    <div v-if="showForm" class="cms-card">
      <div class="cms-card-head">
        <h2 class="cms-card-title">新增目的地</h2>
        <button class="cms-btn cms-btn--sm" @click="closeForm">取消</button>
      </div>
      <div class="cms-row">
        <label class="cms-col cms-field">
          <span class="cms-label">對外 slug</span>
          <input v-model="form.slug" class="cms-input" type="text" maxlength="60" placeholder="guangzhou" />
          <span class="cms-hint">小寫字母、數字與連字號</span>
        </label>
        <label class="cms-col cms-field">
          <span class="cms-label">目的地名稱</span>
          <input v-model="form.name" class="cms-input" type="text" maxlength="40" placeholder="廣州" />
        </label>
        <label class="cms-col cms-field">
          <span class="cms-label">分類</span>
          <select v-model="form.category" class="cms-select">
            <option v-for="c in DESTINATION_CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
          </select>
        </label>
      </div>
      <div class="form-actions">
        <button class="cms-btn cms-btn--primary" :disabled="busy" @click="submit">
          {{ busy ? '建立中…' : '建立並編輯' }}
        </button>
      </div>
    </div>

    <div class="cms-card">
      <div class="cms-card-head">
        <div>
          <h2 class="cms-card-title">目的地列表</h2>
          <p class="cms-card-sub">共 {{ total }} 個</p>
        </div>
        <div class="filter-bar">
          <label class="filter-search">
            <UIcon name="i-lucide-search" class="filter-search-icon" />
            <input
              v-model="q"
              class="cms-input"
              type="search"
              placeholder="搜尋名稱或 slug"
              @input="onSearchInput"
              @keydown.enter="search"
            />
          </label>
          <select v-model="statusFilter" class="cms-select" @change="search">
            <option value="">全部狀態</option>
            <option value="published">已發佈</option>
            <option value="draft">草稿</option>
          </select>
        </div>
      </div>

      <div v-if="loading" class="cms-empty">載入中…</div>
      <div v-else-if="!items.length" class="cms-empty">
        {{ q || statusFilter ? '沒有符合條件的目的地' : '尚無目的地' }}
      </div>
      <template v-else>
        <table class="cms-table cms-table--rows">
          <thead>
            <tr>
              <th>名稱</th>
              <th>分類</th>
              <th>狀態</th>
              <th>最近更新</th>
              <th class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in items" :key="item.id">
              <td>
                <NuxtLink class="cms-cell-title cms-cell-title--link" :to="`/admin/content/destinations/${item.id}`">
                  {{ item.title || '未命名' }}
                </NuxtLink>
                <span class="cms-cell-path">/destination/{{ item.slug || '—' }}</span>
              </td>
              <td class="cms-cell-num">{{ destinationCategoryLabel(item.category || '') || '—' }}</td>
              <td>
                <span class="cms-status-badge" :class="item.status === 'published' ? '' : 'is-idle'">
                  <i class="cms-status-dot" />
                  {{ statusLabel(item.status) }}
                </span>
              </td>
              <td class="cms-cell-num">{{ fmtTime(item.updatedAt) }}</td>
              <td class="col-actions">
                <a
                  v-if="item.path"
                  class="cms-row-act"
                  :href="item.path"
                  target="_blank"
                  rel="noopener"
                >
                  <UIcon name="i-lucide-external-link" />
                  <span>檢視</span>
                </a>
                <NuxtLink class="cms-row-act" :to="`/admin/content/destinations/${item.id}`">
                  <UIcon name="i-lucide-pencil" />
                  <span>編輯</span>
                </NuxtLink>
                <button class="cms-row-act is-danger" :disabled="busy" @click="remove(item)">
                  <UIcon name="i-lucide-trash-2" />
                  <span>刪除</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <div class="cms-pager">
          <span class="cms-pager-info">第 {{ page }} / {{ totalPages }} 頁，共 {{ total }} 個</span>
          <button class="cms-pager-btn" :disabled="page <= 1" @click="prevPage">‹</button>
          <button class="cms-pager-btn is-active">{{ page }}</button>
          <button class="cms-pager-btn" :disabled="page >= totalPages" @click="nextPage">›</button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.cms-card-head {
  flex-wrap: wrap;
  row-gap: 10px;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-bar .cms-select {
  width: 140px;
}

.filter-search {
  position: relative;
  display: block;
  width: 240px;
}

.filter-search-icon {
  position: absolute;
  top: 50%;
  left: 10px;
  transform: translateY(-50%);
  font-size: 15px;
  color: #9ca3af;
  pointer-events: none;
}

.filter-search .cms-input {
  padding-left: 32px;
}

.filter-search .cms-input::-webkit-search-cancel-button {
  display: none;
}

.form-actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.col-actions {
  text-align: right;
  white-space: nowrap;
}

.col-actions .cms-row-act + .cms-row-act {
  margin-left: 2px;
}
</style>
