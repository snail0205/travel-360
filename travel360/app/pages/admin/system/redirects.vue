<script setup lang="ts">
/**
 * Sitemap 與 301（/admin/system/redirects）：維護舊 URL → 新 URL 的重定向。
 * - 列表：關鍵字 + 啟用狀態篩選、分頁
 * - 新增 / 編輯：源路徑、目標路徑、狀態碼、備註、啟用
 * - 前台由 server/middleware/redirects.ts 讀取「已啟用」記錄回 301/302
 */
definePageMeta({ layout: 'admin' })
useHead({ title: 'Sitemap 與 301 | 旅遊360 CMS' })

interface RedirectItem {
  id: number
  sourcePath: string
  targetPath: string
  statusCode: number
  note: string | null
  origin: string
  enabled: boolean
  createdAt: string
}

interface FieldIssue {
  level: string
  field: string
  message: string
}

const STATUS_CODES = [301, 302, 307, 308]

const items = ref<RedirectItem[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20
const q = ref('')
const enabledFilter = ref('')
const loading = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const message = ref('')
const busy = ref(false)

const editingId = ref<number | null>(null)
const showForm = ref(false)
const form = reactive({
  sourcePath: '',
  targetPath: '',
  statusCode: 301,
  note: '',
  enabled: true
})

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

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
    const res = await $fetch<{ data: { items: RedirectItem[]; total: number } }>('/api/admin/redirects', {
      query: {
        q: q.value || undefined,
        enabled: enabledFilter.value || undefined,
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
    errorMessage.value = apiError(err, '載入重定向失敗')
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
  editingId.value = null
  form.sourcePath = ''
  form.targetPath = ''
  form.statusCode = 301
  form.note = ''
  form.enabled = true
  showForm.value = true
}

function openEdit(item: RedirectItem) {
  clearNotices()
  editingId.value = item.id
  form.sourcePath = item.sourcePath
  form.targetPath = item.targetPath
  form.statusCode = item.statusCode
  form.note = item.note || ''
  form.enabled = item.enabled
  showForm.value = true
}

function closeForm() {
  showForm.value = false
  editingId.value = null
}

async function submit() {
  busy.value = true
  clearNotices()
  const body = {
    sourcePath: form.sourcePath.trim(),
    targetPath: form.targetPath.trim(),
    statusCode: form.statusCode,
    note: form.note.trim() || undefined,
    enabled: form.enabled
  }
  try {
    if (editingId.value) {
      await $fetch(`/api/admin/redirects/${editingId.value}`, { method: 'PATCH', body })
      message.value = '重定向已更新'
    } else {
      await $fetch('/api/admin/redirects', { method: 'POST', body })
      message.value = '重定向已新增'
    }
    closeForm()
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '儲存失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function toggleEnabled(item: RedirectItem) {
  clearNotices()
  try {
    await $fetch(`/api/admin/redirects/${item.id}`, {
      method: 'PATCH',
      body: {
        sourcePath: item.sourcePath,
        targetPath: item.targetPath,
        statusCode: item.statusCode,
        note: item.note || undefined,
        enabled: !item.enabled
      }
    })
    item.enabled = !item.enabled
    message.value = item.enabled ? '已啟用' : '已停用'
  } catch (err) {
    errorMessage.value = apiError(err, '操作失敗')
  }
}

async function remove(item: RedirectItem) {
  if (!window.confirm(`確定刪除重定向「${item.sourcePath}」？此操作不可復原。`)) return
  clearNotices()
  try {
    await $fetch(`/api/admin/redirects/${item.id}`, { method: 'DELETE' })
    message.value = '重定向已刪除'
    if (editingId.value === item.id) closeForm()
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
  }
}

function fmtTime(value: string): string {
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
        <h1 class="cms-page-title">Sitemap 與 301</h1>
        <p class="cms-page-sub">
          維護舊網址到新網址的重定向；前台命中「已啟用」的記錄時回應對應狀態碼，避免出現 404 與流量流失。
        </p>
      </div>
      <div class="actions">
        <button class="cms-btn cms-btn--primary" @click="openCreate">＋ 新增重定向</button>
      </div>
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

    <div v-if="showForm" class="cms-card">
      <h2 class="cms-card-title">{{ editingId ? `編輯重定向 #${editingId}` : '新增重定向' }}</h2>
      <div class="cms-row">
        <div class="cms-col cms-field">
          <label class="cms-label">源路徑</label>
          <input v-model="form.sourcePath" class="cms-input" type="text" maxlength="512" placeholder="/old-url" />
          <div class="cms-hint">以 / 開頭，不含 query（?）或錨點（#），不能是 /api、/admin 等系統保留路徑。</div>
        </div>
        <div class="cms-col cms-field">
          <label class="cms-label">目標路徑</label>
          <input v-model="form.targetPath" class="cms-input" type="text" maxlength="512" placeholder="/new-url 或 https://…" />
          <div class="cms-hint">站內以 / 開頭；站外以 http:// 或 https:// 開頭。</div>
        </div>
      </div>
      <div class="cms-row">
        <div class="cms-col cms-field small">
          <label class="cms-label">狀態碼</label>
          <select v-model.number="form.statusCode" class="cms-select">
            <option v-for="code in STATUS_CODES" :key="code" :value="code">{{ code }}</option>
          </select>
          <div class="cms-hint">永久遷移用 301，臨時用 302。</div>
        </div>
        <div class="cms-col cms-field wide">
          <label class="cms-label">備註（可選）</label>
          <input v-model="form.note" class="cms-input" type="text" maxlength="255" placeholder="如：舊版關於我們頁面" />
        </div>
        <div class="cms-col end">
          <label class="cms-checkbox">
            <input v-model="form.enabled" type="checkbox" />
            啟用
          </label>
        </div>
      </div>
      <div class="form-btns">
        <button class="cms-btn cms-btn--primary" :disabled="busy" @click="submit">
          {{ busy ? '儲存中…' : '儲存' }}
        </button>
        <button class="cms-btn" :disabled="busy" @click="closeForm">取消</button>
      </div>
    </div>

    <div class="cms-card">
      <div class="filters">
        <input
          v-model.trim="q"
          class="cms-input filter-q"
          type="text"
          placeholder="搜尋源路徑 / 目標路徑"
          @keyup.enter="search"
        />
        <select v-model="enabledFilter" class="cms-select filter-s" @change="search">
          <option value="">全部狀態</option>
          <option value="true">已啟用</option>
          <option value="false">已停用</option>
        </select>
        <button class="cms-btn" @click="search">搜尋</button>
      </div>

      <div v-if="loading" class="cms-empty">載入中…</div>
      <div v-else-if="!items.length" class="cms-empty">沒有符合條件的重定向</div>
      <table v-else class="cms-table cms-table--rows">
        <thead>
          <tr>
            <th>源路徑</th>
            <th>目標路徑</th>
            <th>狀態碼</th>
            <th>來源</th>
            <th>狀態</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>
              <span class="cms-cell-title">{{ item.sourcePath }}</span>
              <span v-if="item.note" class="cms-cell-path">{{ item.note }}</span>
            </td>
            <td>
              <span class="cms-cell-path">{{ item.targetPath }}</span>
            </td>
            <td>{{ item.statusCode }}</td>
            <td>
              <span class="cms-badge cms-badge--muted">{{ item.origin === 'auto' ? '自動' : '手動' }}</span>
              <span class="cms-cell-path">{{ fmtTime(item.createdAt) }}</span>
            </td>
            <td>
              <span class="cms-badge" :class="item.enabled ? 'cms-badge--published' : 'cms-badge--draft'">
                {{ item.enabled ? '已啟用' : '已停用' }}
              </span>
            </td>
            <td>
              <div class="row-ops">
                <button class="cms-btn cms-btn--sm" @click="toggleEnabled(item)">
                  {{ item.enabled ? '停用' : '啟用' }}
                </button>
                <button class="cms-btn cms-btn--sm" @click="openEdit(item)">編輯</button>
                <button class="cms-btn cms-btn--sm cms-btn--danger" @click="remove(item)">刪除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="cms-pager">
        <span class="cms-pager-info">共 {{ total }} 條 · 第 {{ page }} / {{ totalPages }} 頁</span>
        <button class="cms-pager-btn" :disabled="page <= 1" @click="prevPage">上一頁</button>
        <button class="cms-pager-btn" :disabled="page >= totalPages" @click="nextPage">下一頁</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.filter-q {
  flex: 1;
  min-width: 220px;
  max-width: 360px;
}

.filter-s {
  width: 150px;
}

.cms-col.small {
  flex: 0 0 130px;
  min-width: 110px;
}

.cms-col.wide {
  flex: 2;
}

.cms-col.end {
  flex: 0 0 auto;
  min-width: 90px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding-top: 22px;
}

.form-btns {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.row-ops {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
