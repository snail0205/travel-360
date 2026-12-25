<script setup lang="ts">
/**
 * 頁面管理（/admin/content/pages）：品牌扉頁（about）與法務條款（legal）的列表。
 * - 列表：關鍵字 + 狀態篩選、分頁；顯示 code / 模板 / 對外路徑
 * - 新增：選擇模板與 code，建立空白骨架草稿後跳轉編輯器
 * - 編輯：進入 /admin/content/pages/[id] 編輯器（保存草稿 / 發佈 / 撤回 / 刪除）
 */
import { PAGE_TEMPLATES, createPageDoc, type PageTemplate } from '~~/shared/cms/pages'

definePageMeta({ layout: 'admin' })
useHead({ title: '頁面管理 | 旅遊360 CMS' })

interface PageListItem {
  id: string
  code: string | null
  title: string
  slug: string | null
  template: string | null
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

const items = ref<PageListItem[]>([])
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
  template: 'about' as PageTemplate,
  code: '',
  slug: ''
})

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

function templateLabel(value: string | null): string {
  return PAGE_TEMPLATES.find(t => t.value === value)?.label || value || '—'
}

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
    const res = await $fetch<{ data: { items: PageListItem[]; total: number } }>('/api/admin/entities/pages', {
      query: {
        q: q.value || undefined,
        status: statusFilter.value || undefined,
        page: page.value,
        pageSize
      }
    })
    items.value = res.data.items
    total.value = res.data.total
    if (page.value > totalPages.value) {
      page.value = totalPages.value
      await load()
    }
  } catch (err) {
    errorMessage.value = apiError(err, '載入頁面失敗')
  } finally {
    loading.value = false
  }
}

function search() {
  page.value = 1
  load()
}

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
  const first = PAGE_TEMPLATES[0]
  form.template = (first?.value ?? 'about') as PageTemplate
  form.code = ''
  form.slug = ''
  showForm.value = true
}

function closeForm() {
  showForm.value = false
}

async function submit() {
  busy.value = true
  clearNotices()
  const code = form.code.trim()
  const slug = form.slug.trim() || code
  try {
    const draft = createPageDoc(form.template, code, slug)
    const res = await $fetch<{ data: { id: string } }>('/api/admin/entities/pages', {
      method: 'POST',
      body: { draft }
    })
    closeForm()
    await navigateTo(`/admin/content/pages/${res.data.id}`)
  } catch (err) {
    errorMessage.value = apiError(err, '新增失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function remove(item: PageListItem) {
  if (!window.confirm(`確定刪除頁面「${item.title || item.code || item.id}」？此操作不可還原。`)) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/pages/${item.id}`, { method: 'DELETE' })
    message.value = '頁面已刪除'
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
      <div>
        <h1 class="cms-page-title">頁面管理</h1>
        <p class="cms-page-sub">
          維護品牌扉頁（關於我們）與法務條款（隱私政策 / 用戶協議）；保存草稿後需發佈才對外生效。
        </p>
      </div>
      <button class="cms-btn cms-btn--primary" :disabled="busy" @click="openCreate">＋ 新增頁面</button>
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
        <h2 class="cms-card-title">新增頁面</h2>
        <button class="cms-btn cms-btn--sm" @click="closeForm">取消</button>
      </div>
      <div class="cms-row">
        <label class="cms-col cms-field">
          <span class="cms-label">模板</span>
          <select v-model="form.template" class="cms-select">
            <option v-for="t in PAGE_TEMPLATES" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
          <span class="cms-hint">{{ PAGE_TEMPLATES.find(t => t.value === form.template)?.hint }}</span>
        </label>
        <label class="cms-col cms-field">
          <span class="cms-label">頁面代碼（code）</span>
          <input v-model="form.code" class="cms-input" type="text" maxlength="60" placeholder="如 about-us / privacy" />
          <span class="cms-hint">全站唯一，前台以此查詢；建議沿用對外路徑</span>
        </label>
        <label class="cms-col cms-field">
          <span class="cms-label">對外 slug（留空沿用 code）</span>
          <input v-model="form.slug" class="cms-input" type="text" maxlength="60" placeholder="如 about-us" />
          <span class="cms-hint">小寫字母、數字與連字號；不可用系統保留路徑</span>
        </label>
      </div>
      <div class="form-actions">
        <button class="cms-btn cms-btn--primary" :disabled="busy" @click="submit">
          {{ busy ? '建立中…' : '建立並編輯' }}
        </button>
      </div>
    </div>

    <div class="cms-card">
      <div class="cms-toolbar">
        <input
          v-model="q"
          class="cms-input"
          type="text"
          placeholder="搜尋標題或 code"
          @keydown.enter="search"
        />
        <select v-model="statusFilter" class="cms-select" @change="search">
          <option value="">全部狀態</option>
          <option value="published">已發佈</option>
          <option value="draft">草稿</option>
        </select>
        <button class="cms-btn cms-btn--sm" @click="search">搜尋</button>
      </div>

      <div v-if="loading" class="cms-empty">載入中…</div>
      <div v-else-if="!items.length" class="cms-empty">尚無頁面，點右上角「新增頁面」開始建立。</div>
      <table v-else class="cms-table">
        <thead>
          <tr>
            <th>標題</th>
            <th>代碼</th>
            <th>模板</th>
            <th>狀態</th>
            <th>對外路徑</th>
            <th>最近更新</th>
            <th class="col-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>{{ item.title || '（未命名）' }}</td>
            <td><code>{{ item.code || '—' }}</code></td>
            <td>{{ templateLabel(item.template) }}</td>
            <td>
              <span class="cms-badge" :class="item.status === 'published' ? 'cms-badge--published' : 'cms-badge--draft'">
                {{ statusLabel(item.status) }}
              </span>
            </td>
            <td>
              <a v-if="item.path" :href="item.path" target="_blank" rel="noopener">{{ item.path }}</a>
              <span v-else>—</span>
            </td>
            <td>{{ fmtTime(item.updatedAt) }}</td>
            <td class="col-actions">
              <NuxtLink class="cms-btn cms-btn--sm" :to="`/admin/content/pages/${item.id}`">編輯</NuxtLink>
              <button class="cms-btn cms-btn--sm cms-btn--danger" :disabled="busy" @click="remove(item)">刪除</button>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="total > pageSize" class="cms-pager">
        <button class="cms-btn cms-btn--sm" :disabled="page <= 1" @click="prevPage">上一頁</button>
        <span>第 {{ page }} / {{ totalPages }} 頁（共 {{ total }} 條）</span>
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
  margin-bottom: 12px;
}

.cms-toolbar .cms-input {
  max-width: 260px;
}

.cms-toolbar .cms-select {
  max-width: 160px;
}

.form-actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.col-actions {
  white-space: nowrap;
}

.col-actions .cms-btn {
  margin-right: 6px;
}

code {
  padding: 2px 6px;
  font-size: 12px;
  background: #f3f4f6;
  border-radius: 4px;
}
</style>
