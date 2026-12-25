<script setup lang="ts">
/**
 * 素材库（/admin/media）：上传、搜索、来源筛选、编辑元数据、查看引用、删除。
 * - 上传走服务端中转：POST /api/admin/media（multipart，字段 file）
 * - 删除前若仍被内容引用会返回 409，并列出引用位置；旧站图片（source=legacy）不可删
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '素材庫 | 旅遊360 CMS' })

interface MediaItem {
  id: string
  originalName: string | null
  storageKey: string
  url: string
  mime: string | null
  size: number | null
  width: number | null
  height: number | null
  alt: string | null
  title: string | null
  isDecorative: boolean
  source: string
  status: string
  createdAt: string
}

interface UsageItem {
  domain: string
  entityId: string
  field: string
}

const items = ref<MediaItem[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 24
const q = ref('')
const source = ref('')
const loading = ref(false)
const uploadError = ref('')
const uploading = ref(false)
const uploadProgress = ref('')
const message = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

const editing = ref<MediaItem | null>(null)
const editForm = reactive({ alt: '', title: '', isDecorative: false })
const usage = ref<UsageItem[]>([])
const usageLoading = ref(false)
const saving = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: { items: MediaItem[]; total: number } }>('/api/admin/media', {
      query: { q: q.value || undefined, source: source.value || undefined, page: page.value, pageSize }
    })
    items.value = res.data.items
    total.value = res.data.total
    if (page.value > totalPages.value) {
      page.value = totalPages.value
      await load()
    }
  } catch (err) {
    uploadError.value = apiError(err, '載入素材失敗')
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

function pickFiles() {
  fileInput.value?.click()
}

async function onFilesSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return

  uploadError.value = ''
  message.value = ''
  uploading.value = true
  let ok = 0
  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i]!
      uploadProgress.value = `上傳中 ${i + 1}/${files.length}：${file.name}`
      const form = new FormData()
      form.append('file', file)
      try {
        await $fetch('/api/admin/media', { method: 'POST', body: form })
        ok++
      } catch (err) {
        uploadError.value = `${file.name}：${apiError(err, '上傳失敗')}`
      }
    }
    if (ok) message.value = `已上傳 ${ok} 個檔案`
    page.value = 1
    await load()
  } finally {
    uploading.value = false
    uploadProgress.value = ''
  }
}

function formatSize(bytes: number | null): string {
  if (bytes == null) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

function isPdf(item: MediaItem): boolean {
  return item.mime === 'application/pdf'
}

async function copyUrl(item: MediaItem) {
  try {
    await navigator.clipboard.writeText(item.url)
    message.value = `已複製：${item.url}`
  } catch {
    uploadError.value = `無法存取剪貼簿，請手動複製：${item.url}`
  }
}

async function openEditor(item: MediaItem) {
  editing.value = item
  editForm.alt = item.alt || ''
  editForm.title = item.title || ''
  editForm.isDecorative = item.isDecorative
  usage.value = []
  usageLoading.value = true
  try {
    const res = await $fetch<{ data: { items: UsageItem[] } }>(`/api/admin/media/${item.id}/usage`)
    usage.value = res.data.items
  } catch {
    usage.value = []
  } finally {
    usageLoading.value = false
  }
}

function closeEditor() {
  editing.value = null
}

async function saveEdit() {
  if (!editing.value) return
  saving.value = true
  uploadError.value = ''
  try {
    await $fetch(`/api/admin/media/${editing.value.id}`, {
      method: 'PATCH',
      body: { alt: editForm.alt, title: editForm.title, isDecorative: editForm.isDecorative }
    })
    message.value = '素材資料已更新'
    editing.value = null
    await load()
  } catch (err) {
    uploadError.value = apiError(err, '儲存失敗')
  } finally {
    saving.value = false
  }
}

async function remove(item: MediaItem) {
  if (!window.confirm(`確定刪除「${item.originalName || item.id}」？此操作不可復原。`)) return
  uploadError.value = ''
  message.value = ''
  try {
    await $fetch(`/api/admin/media/${item.id}`, { method: 'DELETE' })
    message.value = '素材已刪除'
    if (editing.value?.id === item.id) editing.value = null
    await load()
  } catch (err) {
    uploadError.value = apiError(err, '刪除失敗')
  }
}

onMounted(load)
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <div>
        <h1 class="cms-page-title">素材庫</h1>
        <p class="cms-page-sub">
          上傳圖片或 PDF 供內容使用；站內圖片為既有素材（未經後台上傳），不可在此刪除。
        </p>
      </div>
      <div class="actions">
        <button class="cms-btn cms-btn--primary" :disabled="uploading" @click="pickFiles">
          {{ uploading ? '上傳中…' : '上傳素材' }}
        </button>
        <input
          ref="fileInput"
          type="file"
          class="file-input"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          multiple
          @change="onFilesSelected"
        />
      </div>
    </div>

    <div v-if="uploadProgress" class="cms-alert cms-alert--info">{{ uploadProgress }}</div>
    <div v-if="uploadError" class="cms-errors">{{ uploadError }}</div>
    <div v-if="message" class="cms-alert cms-alert--ok">{{ message }}</div>

    <div class="cms-card">
      <div class="filters">
        <input
          v-model.trim="q"
          class="cms-input filter-q"
          type="text"
          placeholder="搜尋檔名 / alt / 標題"
          @keyup.enter="search"
        />
        <select v-model="source" class="cms-select filter-s" @change="search">
          <option value="">全部來源</option>
          <option value="upload">後台上傳</option>
          <option value="legacy">站內圖片</option>
        </select>
        <button class="cms-btn" @click="search">搜尋</button>
      </div>

      <div v-if="loading" class="cms-empty">載入中…</div>
      <div v-else-if="!items.length" class="cms-empty">沒有符合條件的素材</div>
      <div v-else class="grid">
        <div v-for="item in items" :key="item.id" class="media-card" :class="{ 'is-editing': editing?.id === item.id }">
          <div class="thumb">
            <img v-if="!isPdf(item)" :src="item.url" :alt="item.alt || item.originalName || ''" loading="lazy" />
            <div v-else class="pdf">PDF</div>
          </div>
          <div class="meta">
            <div class="name" :title="item.originalName || item.storageKey">{{ item.originalName || '(未命名)' }}</div>
            <div class="sub">
              {{ item.width && item.height ? `${item.width}×${item.height} · ` : '' }}{{ formatSize(item.size) }}
              <span class="cms-badge cms-badge--muted">{{ item.source === 'legacy' ? '站內圖片' : '後台上傳' }}</span>
            </div>
            <div v-if="item.alt" class="alt">alt: {{ item.alt }}</div>
          </div>
          <div class="ops">
            <button class="cms-btn cms-btn--sm" @click="openEditor(item)">編輯</button>
            <button class="cms-btn cms-btn--sm" @click="copyUrl(item)">複製 URL</button>
            <button
              class="cms-btn cms-btn--sm cms-btn--danger"
              :disabled="item.source === 'legacy'"
              @click="remove(item)"
            >
              刪除
            </button>
          </div>
        </div>
      </div>

      <div class="pager">
        <span>共 {{ total }} 個 · 第 {{ page }} / {{ totalPages }} 頁</span>
        <div class="pager-btns">
          <button class="cms-btn cms-btn--sm" :disabled="page <= 1" @click="prevPage">上一頁</button>
          <button class="cms-btn cms-btn--sm" :disabled="page >= totalPages" @click="nextPage">下一頁</button>
        </div>
      </div>
    </div>

    <div v-if="editing" class="cms-card">
      <h2 class="cms-card-title">編輯素材：{{ editing.originalName || editing.id }}</h2>
      <div class="editor">
        <div class="editor-form">
          <div class="cms-field">
            <label class="cms-label">標題（title）</label>
            <input v-model="editForm.title" class="cms-input" type="text" maxlength="255" />
          </div>
          <div class="cms-field">
            <label class="cms-label">替代文字（alt）</label>
            <input v-model="editForm.alt" class="cms-input" type="text" maxlength="255" />
            <div class="cms-hint">非裝飾性圖片必填，供無障礙與 SEO 使用。</div>
          </div>
          <label class="cms-checkbox">
            <input v-model="editForm.isDecorative" type="checkbox" />
            這是裝飾性圖片（可省略 alt）
          </label>
          <div class="editor-btns">
            <button class="cms-btn cms-btn--primary" :disabled="saving" @click="saveEdit">
              {{ saving ? '儲存中…' : '儲存' }}
            </button>
            <button class="cms-btn" :disabled="saving" @click="closeEditor">取消</button>
          </div>
        </div>
        <div class="editor-usage">
          <div class="cms-label">引用位置</div>
          <div v-if="usageLoading" class="cms-hint">查詢中…</div>
          <div v-else-if="!usage.length" class="cms-hint">目前沒有內容引用此素材。</div>
          <ul v-else class="usage-list">
            <li v-for="(u, i) in usage" :key="i">{{ u.domain }} / {{ u.entityId }} → {{ u.field }}</li>
          </ul>
        </div>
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

.file-input {
  display: none;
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

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 14px;
}

.media-card {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
  display: flex;
  flex-direction: column;
}

.media-card.is-editing {
  border-color: #2563eb;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
}

.thumb {
  height: 140px;
  background: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.thumb img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.pdf {
  font-size: 16px;
  font-weight: 700;
  color: #9ca3af;
  letter-spacing: 0.08em;
}

.meta {
  padding: 10px 12px 6px;
  flex: 1;
}

.name {
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sub {
  margin-top: 4px;
  font-size: 12px;
  color: #6b7280;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.alt {
  margin-top: 4px;
  font-size: 12px;
  color: #6b7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ops {
  display: flex;
  gap: 6px;
  padding: 8px 12px 12px;
  flex-wrap: wrap;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  font-size: 13px;
  color: #6b7280;
}

.pager-btns {
  display: flex;
  gap: 8px;
}

.editor {
  display: flex;
  gap: 24px;
  flex-wrap: wrap;
}

.editor-form {
  flex: 1;
  min-width: 260px;
}

.editor-usage {
  flex: 1;
  min-width: 260px;
}

.editor-btns {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}

.usage-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: #374151;
  line-height: 1.8;
  word-break: break-all;
}
</style>
