<script setup lang="ts">
/**
 * 定時發佈（內容實體 / 模組配置共用元件，需求文檔 §6.4 P1）。
 * - 為當前對象設定一個未來的預約發佈時間；到點由外部 cron 自動發佈當前草稿
 * - 已存在預約時顯示預約時間，可重新設定或取消
 * - 具備 content.publish 權限者才顯示入口
 *
 * 用法：<SchedulePublish :api-base="`/api/admin/entities/pages/${id}`" :dirty="dirty"
 *          :before-schedule="() => saveDraft(false)" @changed="onScheduleChanged" />
 */
interface ScheduleItem {
  id: number
  scheduledAt: string
  status: string
  operatorId: string
  publishedVersion: number | null
}

const props = defineProps<{
  /** 預約接口的基準路徑：/api/admin/entities/<type>/<id> 或 /api/admin/modules/<key> */
  apiBase: string
  /** 是否有未儲存的修改（設定前會先要求儲存，因為到點發佈的是已儲存草稿） */
  dirty?: boolean
  /** 列表 / 表格等緊湊場景使用小尺寸按鈕 */
  small?: boolean
  /** 設定前先儲存草稿（回傳 false 表示儲存失敗，中止預約） */
  beforeSchedule?: () => Promise<boolean>
}>()

const emit = defineEmits<{ changed: [] }>()

const item = ref<ScheduleItem | null>(null)
const canPublish = ref(false)
const permissionsLoaded = ref(false)

const open = ref(false)
const inputValue = ref('')
const error = ref('')
const message = ref('')
const submitting = ref(false)
const cancelling = ref(false)
const loading = ref(false)

function apiMessage(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

/** ISO → datetime-local 輸入值（瀏覽器本地時區） */
function toInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
/** datetime-local 輸入值 → ISO 字串 */
function fromInput(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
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
    canPublish.value = Array.isArray(res.permissions) && res.permissions.includes('content.publish')
  } catch {
    canPublish.value = false
  } finally {
    permissionsLoaded.value = true
  }
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: ScheduleItem | null }>(`${props.apiBase}/schedule`)
    item.value = res.data ?? null
  } catch {
    item.value = null
  } finally {
    loading.value = false
  }
}

async function openDialog() {
  open.value = true
  error.value = ''
  message.value = ''
  inputValue.value = item.value ? toInput(item.value.scheduledAt) : ''
  await Promise.all([loadPermissions(), load()])
  if (!inputValue.value) {
    // 預設一小時後
    inputValue.value = toInput(new Date(Date.now() + 60 * 60 * 1000).toISOString())
  }
}

function closeDialog() {
  if (submitting.value || cancelling.value) return
  open.value = false
}

async function confirmSchedule() {
  if (!inputValue.value) {
    error.value = '請選擇預約發佈時間'
    return
  }
  const iso = fromInput(inputValue.value)
  if (!iso) {
    error.value = '預約發佈時間格式不正確'
    return
  }
  if (new Date(iso).getTime() <= Date.now()) {
    error.value = '預約發佈時間必須晚於現在'
    return
  }
  if (props.dirty && props.beforeSchedule) {
    const saved = await props.beforeSchedule()
    if (!saved) return
  }
  submitting.value = true
  error.value = ''
  message.value = ''
  try {
    await $fetch(`${props.apiBase}/schedule`, { method: 'POST', body: { scheduledAt: iso } })
    await load()
    message.value = `已設定定時發佈：${fmtTime(item.value?.scheduledAt ?? iso)}`
    emit('changed')
  } catch (err) {
    error.value = apiMessage(err, '設定定時發佈失敗')
  } finally {
    submitting.value = false
  }
}

async function cancelSchedule() {
  if (!window.confirm('取消此預約發佈？取消後到點不會自動發佈。')) return
  cancelling.value = true
  error.value = ''
  message.value = ''
  try {
    await $fetch(`${props.apiBase}/schedule`, { method: 'DELETE' })
    await load()
    message.value = '已取消預約發佈'
    emit('changed')
  } catch (err) {
    error.value = apiMessage(err, '取消預約失敗')
  } finally {
    cancelling.value = false
  }
}

onMounted(() => {
  void loadPermissions().then(() => {
    if (canPublish.value) void load()
  })
})
</script>

<template>
  <button
    v-if="canPublish"
    type="button"
    class="cms-btn"
    :class="[small ? 'cms-btn--sm' : '', item ? 'is-scheduled' : '']"
    :title="item ? `已排程 ${fmtTime(item.scheduledAt)}` : ''"
    @click="openDialog"
  >
    {{ item ? `已排程 ${fmtTime(item.scheduledAt)}` : '定時發佈' }}
  </button>

  <Teleport to="body">
    <div v-if="open" class="cms-mask" @click.self="closeDialog">
      <div class="cms-dialog cms-dialog--sm" role="dialog" aria-modal="true" aria-label="定時發佈">
        <header class="cms-dialog-head">
          <h3 class="cms-dialog-title">定時發佈</h3>
          <button type="button" class="cms-dialog-close" aria-label="關閉" @click="closeDialog">✕</button>
        </header>

        <div class="cms-dialog-body sp-body">
          <p class="sp-tip">到點後系統會自動發佈「已儲存的草稿」；發佈前仍會執行一次發佈前校驗，校驗不通過則不會改變線上內容。</p>

          <div v-if="loading" class="sp-empty">載入中…</div>
          <template v-else>
            <div v-if="item" class="sp-current">
              <span class="sp-current__label">目前預約</span>
              <span class="sp-current__time">{{ fmtTime(item.scheduledAt) }}</span>
              <button type="button" class="cms-btn cms-btn--sm cms-btn--danger" :disabled="cancelling" @click="cancelSchedule">
                {{ cancelling ? '取消中…' : '取消預約' }}
              </button>
            </div>
            <p v-else class="sp-empty">目前沒有預約。</p>

            <label class="sp-field">
              <span class="cms-label">{{ item ? '重新設定預約時間' : '預約發佈時間' }}</span>
              <input v-model="inputValue" class="cms-input" type="datetime-local" />
            </label>
          </template>

          <p v-if="error" class="sp-error">{{ error }}</p>
          <p v-if="message" class="sp-ok">{{ message }}</p>
        </div>

        <footer class="cms-dialog-foot">
          <button type="button" class="cms-btn" @click="closeDialog">關閉</button>
          <button
            type="button"
            class="cms-btn cms-btn--primary"
            :disabled="submitting || loading"
            @click="confirmSchedule"
          >
            {{ submitting ? '設定中…' : (item ? '更新預約' : '確認預約') }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.cms-btn.is-scheduled {
  border-color: #b7e6cd;
  color: var(--cms-brand-deep);
  background: var(--cms-brand-soft);
}

.sp-tip {
  margin-bottom: 12px;
  padding: 8px 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--cms-ink-soft);
  background: #f7f8fa;
  border-radius: var(--cms-radius-sm);
}

.sp-current {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.sp-current__label {
  font-size: 12px;
  color: #6b7280;
}

.sp-current__time {
  font-size: 13px;
  font-weight: 700;
  color: #111827;
}

.sp-field {
  display: block;
}

.sp-empty {
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--cms-muted);
}

.sp-error {
  margin-top: 12px;
  padding: 8px 12px;
  font-size: 13px;
  color: #991b1b;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: var(--cms-radius-sm);
}

.sp-ok {
  margin-top: 12px;
  padding: 8px 12px;
  font-size: 13px;
  color: #166534;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: var(--cms-radius-sm);
}
</style>
