<script setup lang="ts">
/**
 * 版本歷史與還原（內容實體 / 模組配置共用元件）。
 * - 列出該對象的歷史版本（每次發佈 / 撤回 / 還原各記一條，來自 publish_revisions 快照）
 * - 點選左側版本可查看該版本的完整內容快照
 * - 具備 content.publish 權限者可「還原並發佈」；服務端仍會再走一次發佈前校驗
 *
 * 用法：<VersionHistory :api-base="`/api/admin/entities/pages/${id}`" @rolled-back="load" />
 */
interface RevisionItem {
  id: number
  version: number
  action: string
  operatorId: string | null
  operatorName: string | null
  createdAt: string
}

const props = defineProps<{
  /** 版本接口的基準路徑：/api/admin/entities/<type>/<id> 或 /api/admin/modules/<key> */
  apiBase: string
  /** 目前是否有未儲存的修改（還原前會多一句提醒，因為會覆蓋草稿） */
  dirty?: boolean
  /** 列表 / 表格等緊湊場景使用小尺寸按鈕 */
  small?: boolean
}>()

const emit = defineEmits<{ 'rolled-back': [] }>()

const ACTION_LABELS: Record<string, string> = {
  publish: '發佈',
  retract: '撤回',
  rollback: '還原'
}

const open = ref(false)
const items = ref<RevisionItem[]>([])
const total = ref(0)
const loading = ref(false)
const error = ref('')
const message = ref('')
const canRollback = ref(false)
const permissionsLoaded = ref(false)

const detailId = ref<number | null>(null)
const detail = ref<RevisionItem | null>(null)
const detailSnapshot = ref('')
const detailLoading = ref(false)
const rollingBack = ref(false)

function apiMessage(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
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

async function loadPermissions() {
  if (permissionsLoaded.value) return
  try {
    const res = await $fetch<{ permissions?: string[] }>('/api/admin/auth/me')
    canRollback.value = Array.isArray(res.permissions) && res.permissions.includes('content.publish')
  } catch {
    canRollback.value = false
  } finally {
    permissionsLoaded.value = true
  }
}

async function loadList() {
  loading.value = true
  error.value = ''
  try {
    const res = await $fetch<{ data: { items: RevisionItem[]; total: number } }>(`${props.apiBase}/versions`, {
      query: { pageSize: 50 }
    })
    items.value = res.data.items
    total.value = res.data.total
  } catch (err) {
    error.value = apiMessage(err, '載入版本歷史失敗')
  } finally {
    loading.value = false
  }
}

async function openDialog() {
  open.value = true
  message.value = ''
  error.value = ''
  detailId.value = null
  detail.value = null
  detailSnapshot.value = ''
  await Promise.all([loadPermissions(), loadList()])
}

function closeDialog() {
  if (rollingBack.value) return
  open.value = false
}

async function selectRevision(item: RevisionItem) {
  detailId.value = item.id
  detailLoading.value = true
  error.value = ''
  try {
    const res = await $fetch<{ data: RevisionItem & { snapshot: unknown } }>(
      `${props.apiBase}/versions/${item.id}`
    )
    detail.value = res.data
    detailSnapshot.value = res.data.snapshot === null ? '（此版本沒有快照內容）' : JSON.stringify(res.data.snapshot, null, 2)
  } catch (err) {
    detail.value = null
    detailSnapshot.value = ''
    error.value = apiMessage(err, '載入版本內容失敗')
  } finally {
    detailLoading.value = false
  }
}

async function rollback() {
  if (detailId.value === null) return
  const label = detail.value ? `v${detail.value.version}` : '此版本'
  const extra = props.dirty ? '　目前有未儲存的修改，會被此版本覆蓋。' : ''
  if (!window.confirm(`確定要還原到 ${label} 並立即發佈？${extra}`)) return
  rollingBack.value = true
  error.value = ''
  message.value = ''
  try {
    await $fetch(`${props.apiBase}/versions/${detailId.value}/rollback`, { method: 'POST' })
    message.value = `已還原到 ${label} 並發佈`
    emit('rolled-back')
    await loadList()
  } catch (err) {
    error.value = apiMessage(err, '還原失敗')
  } finally {
    rollingBack.value = false
  }
}
</script>

<template>
  <button type="button" class="cms-btn" :class="{ 'cms-btn--sm': small }" @click="openDialog">版本歷史</button>

  <Teleport to="body">
    <div v-if="open" class="cms-mask" @click.self="closeDialog">
      <div class="cms-dialog cms-dialog--lg" role="dialog" aria-modal="true" aria-label="版本歷史">
        <header class="cms-dialog-head vh-head">
          <h3 class="cms-dialog-title">版本歷史<span class="vh-count">共 {{ total }} 個版本</span></h3>
          <button type="button" class="cms-dialog-close" aria-label="關閉" @click="closeDialog">✕</button>
        </header>

        <div class="vh-body">
          <div class="vh-list">
            <div v-if="loading" class="vh-empty">載入中…</div>
            <div v-else-if="!items.length" class="vh-empty">
              尚無版本記錄。首次發佈或撤回後，對應快照會出現在這裡。
            </div>
            <button
              v-for="item in items"
              v-else
              :key="item.id"
              type="button"
              class="vh-item"
              :class="{ 'is-active': item.id === detailId }"
              @click="selectRevision(item)"
            >
              <span class="vh-item__v">v{{ item.version }}</span>
              <span class="vh-tag" :class="`vh-tag--${item.action}`">
                {{ ACTION_LABELS[item.action] || item.action }}
              </span>
              <span class="vh-item__meta">{{ item.operatorName || '—' }}　{{ fmtTime(item.createdAt) }}</span>
            </button>
          </div>

          <div class="vh-detail">
            <div v-if="detailLoading" class="vh-empty">載入中…</div>
            <template v-else-if="detail">
              <p class="vh-detail__meta">
                v{{ detail.version }}　·　{{ ACTION_LABELS[detail.action] || detail.action }}　·　{{
                  detail.operatorName || '—'
                }}　·　{{ fmtTime(detail.createdAt) }}
              </p>
              <pre class="vh-json">{{ detailSnapshot }}</pre>
            </template>
            <div v-else class="vh-empty">從左側選擇一個版本以查看內容。</div>
          </div>
        </div>

        <p v-if="error" class="vh-error">{{ error }}</p>
        <p v-if="message" class="vh-ok">{{ message }}</p>

        <footer class="cms-dialog-foot vh-foot">
          <span v-if="!canRollback" class="vh-hint">目前帳號沒有發佈權限，僅能查看版本。</span>
          <button type="button" class="cms-btn" @click="closeDialog">關閉</button>
          <button
            v-if="canRollback"
            type="button"
            class="cms-btn cms-btn--primary"
            :disabled="rollingBack || detailId === null"
            @click="rollback"
          >
            {{ rollingBack ? '還原中…' : '還原並發佈此版本' }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.vh-head h3 {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.vh-count {
  font-size: 12px;
  font-weight: 400;
  color: var(--cms-muted);
}

.vh-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.vh-list {
  flex: 0 0 300px;
  overflow-y: auto;
  border-right: 1px solid var(--cms-line);
  padding: 8px;
}

.vh-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: none;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.vh-item:hover {
  background: var(--cms-line-soft);
}

.vh-item.is-active {
  border-color: #b7e6cd;
  background: var(--cms-brand-soft);
}

.vh-item__v {
  font-size: 13px;
  font-weight: 700;
  color: #111827;
}

.vh-item__meta {
  flex: 1 0 100%;
  font-size: 12px;
  color: var(--cms-muted);
}

.vh-tag {
  padding: 1px 6px;
  border-radius: 10px;
  font-size: 11px;
  background: var(--cms-line-soft);
  color: var(--cms-ink-soft);
}

.vh-tag--publish {
  background: #dcfce7;
  color: #166534;
}

.vh-tag--retract {
  background: #fee2e2;
  color: #991b1b;
}

.vh-tag--rollback {
  background: #fef3c7;
  color: #92400e;
}

.vh-detail {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 12px 16px;
  overflow: hidden;
}

.vh-detail__meta {
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--cms-muted);
}

.vh-json {
  flex: 1;
  min-height: 200px;
  margin: 0;
  padding: 12px;
  overflow: auto;
  background: #0f172a;
  color: #e2e8f0;
  border-radius: var(--cms-radius-sm);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.vh-empty {
  padding: 16px;
  font-size: 13px;
  color: var(--cms-muted);
}

.vh-error {
  margin: 0 20px 10px;
  padding: 8px 12px;
  font-size: 13px;
  color: #991b1b;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: var(--cms-radius-sm);
}

.vh-ok {
  margin: 0 20px 10px;
  padding: 8px 12px;
  font-size: 13px;
  color: #166534;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: var(--cms-radius-sm);
}

.vh-hint {
  margin-right: auto;
  font-size: 12px;
  color: var(--cms-muted);
}
</style>
