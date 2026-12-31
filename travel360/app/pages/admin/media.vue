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
const editError = ref('')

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
  editError.value = ''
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
  if (saving.value) return
  editing.value = null
  editError.value = ''
}

async function saveEdit() {
  if (!editing.value || saving.value) return
  saving.value = true
  editError.value = ''
  try {
    await $fetch(`/api/admin/media/${editing.value.id}`, {
      method: 'PATCH',
      body: { alt: editForm.alt, title: editForm.title, isDecorative: editForm.isDecorative }
    })
    message.value = '素材資料已更新'
    editing.value = null
    await load()
  } catch (err) {
    editError.value = apiError(err, '儲存失敗')
  } finally {
    saving.value = false
  }
}

/** Esc 關閉編輯彈窗（儲存中不回應） */
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && editing.value) {
    event.preventDefault()
    closeEditor()
  }
}

// 彈窗開啟時鎖定頁面滾動，避免滾輪穿透到底下的素材網格
watch(editing, value => {
  document.body.style.overflow = value ? 'hidden' : ''
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})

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

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  void load()
})
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">素材庫</h1>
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

    <Teleport to="body">
      <div v-if="editing" class="cms-mask" @click.self="closeEditor">
        <div class="cms-dialog mi-dialog" role="dialog" aria-modal="true" aria-labelledby="mi-title">
          <header class="cms-dialog-head">
            <h2 id="mi-title" class="cms-dialog-title">
              編輯素材
              <span class="mi-filename" :title="editing.originalName || editing.storageKey">
                {{ editing.originalName || editing.id }}
              </span>
            </h2>
            <button
              type="button"
              class="cms-dialog-close"
              aria-label="關閉"
              :disabled="saving"
              @click="closeEditor"
            >
              ✕
            </button>
          </header>

          <div class="cms-dialog-body mi-body">
            <div class="mi-preview">
              <div class="mi-preview-frame">
                <img
                  v-if="!isPdf(editing)"
                  :src="editing.url"
                  :alt="editForm.alt || editing.originalName || ''"
                />
                <div v-else class="pdf">PDF</div>
              </div>
              <dl class="mi-meta">
                <div>
                  <dt>尺寸</dt>
                  <dd>
                    {{ editing.width && editing.height ? `${editing.width} × ${editing.height}` : '—' }}
                  </dd>
                </div>
                <div>
                  <dt>大小</dt>
                  <dd>{{ formatSize(editing.size) }}</dd>
                </div>
                <div>
                  <dt>來源</dt>
                  <dd>{{ editing.source === 'legacy' ? '站內圖片' : '後台上傳' }}</dd>
                </div>
                <div>
                  <dt>路徑</dt>
                  <dd class="mi-url" :title="editing.url">{{ editing.url }}</dd>
                </div>
              </dl>
            </div>

            <div class="mi-form">
              <div v-if="editError" class="cms-errors">{{ editError }}</div>

              <div class="cms-field">
                <label class="cms-label" for="mi-title-input">標題（title）</label>
                <input
                  id="mi-title-input"
                  v-model="editForm.title"
                  class="cms-input"
                  type="text"
                  maxlength="255"
                  placeholder="用於後台辨識與圖片標題"
                  @keyup.enter="saveEdit"
                />
              </div>
              <div class="cms-field">
                <label class="cms-label" for="mi-alt-input">替代文字（alt）</label>
                <input
                  id="mi-alt-input"
                  v-model="editForm.alt"
                  class="cms-input"
                  type="text"
                  maxlength="255"
                  placeholder="簡短描述圖片內容"
                  @keyup.enter="saveEdit"
                />
                <div class="cms-hint">非裝飾性圖片必填，供無障礙與 SEO 使用。</div>
              </div>
              <label class="cms-checkbox">
                <input v-model="editForm.isDecorative" type="checkbox" />
                這是裝飾性圖片（可省略 alt）
              </label>

              <div class="mi-usage">
                <div class="cms-label">引用位置</div>
                <div v-if="usageLoading" class="cms-hint">查詢中…</div>
                <div v-else-if="!usage.length" class="cms-hint">目前沒有內容引用此素材。</div>
                <ul v-else class="usage-list">
                  <li v-for="(u, i) in usage" :key="i">{{ u.domain }} / {{ u.entityId }} → {{ u.field }}</li>
                </ul>
              </div>
            </div>
          </div>

          <footer class="cms-dialog-foot">
            <button class="cms-btn" type="button" :disabled="saving" @click="closeEditor">取消</button>
            <button class="cms-btn cms-btn--primary" type="button" :disabled="saving" @click="saveEdit">
              {{ saving ? '儲存中…' : '儲存' }}
            </button>
          </footer>
        </div>
      </div>
    </Teleport>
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
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius-sm);
  overflow: hidden;
  background: #fff;
  display: flex;
  flex-direction: column;
  transition: border-color 0.16s ease;
}

.media-card:hover {
  border-color: #cfd8e3;
}

.media-card.is-editing {
  border-color: var(--cms-brand);
  box-shadow: 0 0 0 2px rgba(14, 122, 74, 0.12);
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

.mi-dialog {
  width: 760px;
}

.mi-filename {
  margin-left: 8px;
  font-size: 13px;
  font-weight: 400;
  color: var(--cms-muted);
}

.mi-body {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  gap: 22px;
  align-items: start;
}

.mi-preview {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mi-preview-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 170px;
  overflow: hidden;
  background: #f3f4f6;
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius-sm);
}

.mi-preview-frame img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.mi-preview-frame .pdf {
  font-size: 16px;
  font-weight: 700;
  color: #9ca3af;
  letter-spacing: 0.08em;
}

.mi-meta {
  display: grid;
  gap: 6px;
  margin: 0;
  font-size: 12.5px;
}

.mi-meta > div {
  display: flex;
  gap: 8px;
}

.mi-meta dt {
  flex: none;
  width: 30px;
  color: var(--cms-muted);
}

.mi-meta dd {
  min-width: 0;
  margin: 0;
  color: #374151;
}

.mi-url {
  display: -webkit-box;
  overflow: hidden;
  word-break: break-all;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.mi-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.mi-form .cms-field {
  margin-bottom: 0;
}

.mi-usage {
  padding-top: 12px;
  border-top: 1px dashed var(--cms-line);
}

.usage-list {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 13px;
  color: #374151;
  line-height: 1.8;
  word-break: break-all;
}

@media (max-width: 720px) {
  .mi-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
