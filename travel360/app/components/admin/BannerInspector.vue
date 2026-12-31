<script setup lang="ts">
/**
 * Banner 編輯表單（可複用元件）：
 *   - Banner 管理頁的「新增 / 編輯」表單
 *   - 首頁 Page Builder 右欄：畫布點選輪播幻燈片後直接更換圖片 / 連結
 *
 * 沿用 banners 內容實體的草稿 / 發佈流程：
 *   bannerId 為 null 時建立新草稿；有值時讀取該 Banner 並以樂觀鎖 PATCH 儲存草稿。
 *   儲存草稿只影響「預覽」，需另外發佈才會在公開前台生效（首頁的「發佈」不會發佈 Banner）。
 */
import { BANNER_LINK_TYPES, BANNER_POSITIONS } from '~~/shared/cms/banners'

interface BannerDraft {
  position: string
  title: string
  image: string
  link: { type: string; target: string }
  sort: number
  enabled: boolean
  startAt: string | null
  endAt: string | null
  note?: string
}
interface BannerRow {
  id: string
  status: string
  version: number
  draft: BannerDraft
  publishedAt: string | null
  updatedAt: string
  published?: unknown
}
interface FieldIssue {
  level: string
  field: string
  message: string
}

const props = withDefaults(
  defineProps<{
    /** 要編輯的 Banner id；null 表示新增草稿 */
    bannerId: string | null
    /** 新增時預設的位置 */
    position?: string
  }>(),
  { position: 'home_pc' }
)

const emit = defineEmits<{
  saved: [id: string]
  published: [id: string]
  cancel: []
}>()

const loading = ref(false)
const busy = ref(false)
const banner = ref<BannerRow | null>(null)
const version = ref(0)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const successMessage = ref('')
const mediaOpen = ref(false)
let mediaApply: ((url: string) => void) | null = null
let mounted = false

const form = reactive({
  position: 'home_pc',
  title: '',
  image: '',
  linkType: 'custom',
  linkTarget: '',
  sort: 0,
  enabled: true,
  startAt: '',
  endAt: '',
  note: ''
})

const positionRatio = computed(
  () => BANNER_POSITIONS.find(p => p.value === form.position)?.ratio || ''
)
const isPublished = computed(() => banner.value?.status === 'published')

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
  successMessage.value = ''
}

function toInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function fromInput(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function resetForm(position = 'home_pc') {
  form.position = position
  form.title = ''
  form.image = ''
  form.linkType = 'custom'
  form.linkTarget = ''
  form.sort = 0
  form.enabled = true
  form.startAt = ''
  form.endAt = ''
  form.note = ''
}

function applyRow(row: BannerRow) {
  const d = row.draft
  form.position = d.position || 'home_pc'
  form.title = d.title || ''
  form.image = d.image || ''
  form.linkType = d.link?.type || 'custom'
  form.linkTarget = d.link?.target || ''
  form.sort = typeof d.sort === 'number' ? d.sort : 0
  form.enabled = d.enabled !== false
  form.startAt = toInput(d.startAt)
  form.endAt = toInput(d.endAt)
  form.note = d.note || ''
}

async function load() {
  clearNotices()
  if (!props.bannerId) {
    banner.value = null
    version.value = 0
    resetForm(props.position)
    return
  }
  loading.value = true
  try {
    const res = await $fetch<{ data: BannerRow }>(`/api/admin/entities/banners/${props.bannerId}`)
    banner.value = res.data
    version.value = res.data.version
    applyRow(res.data)
  } catch (err) {
    errorMessage.value = apiError(err, '載入 Banner 失敗')
  } finally {
    loading.value = false
  }
}

function buildDraft(): BannerDraft {
  return {
    position: form.position,
    title: form.title.trim(),
    image: form.image.trim(),
    link: { type: form.linkType, target: form.linkTarget.trim() },
    sort: Number(form.sort) || 0,
    enabled: form.enabled,
    startAt: fromInput(form.startAt),
    endAt: fromInput(form.endAt),
    note: form.note.trim()
  }
}

/** 儲存草稿：只寫 Banner 的 draft 快照（不影響公開前台） */
async function submit() {
  busy.value = true
  clearNotices()
  const draft = buildDraft()
  try {
    if (props.bannerId) {
      const res = await $fetch<{ data: { version: number } }>(
        `/api/admin/entities/banners/${props.bannerId}`,
        { method: 'PATCH', body: { version: version.value, draft } }
      )
      version.value = res.data.version
      successMessage.value = `Banner 草稿已儲存（版本 ${res.data.version}）`
      await refreshRow(props.bannerId)
      emit('saved', props.bannerId)
    } else {
      const res = await $fetch<{ data: { id: string; version: number } }>('/api/admin/entities/banners', {
        method: 'POST',
        body: { draft }
      })
      version.value = res.data.version
      successMessage.value = 'Banner 草稿已建立'
      emit('saved', res.data.id)
    }
  } catch (err) {
    errorMessage.value = apiError(err, '儲存失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function refreshRow(id: string) {
  try {
    const res = await $fetch<{ data: BannerRow }>(`/api/admin/entities/banners/${id}`)
    banner.value = res.data
    version.value = res.data.version
  } catch {
    // 僅重新整理狀態顯示，失敗不影響已儲存結果
  }
}

/** 發佈 Banner（公開前台才會更新；與首頁模組的發佈是兩個獨立動作） */
async function publish() {
  if (!props.bannerId) return
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { unchanged: boolean; invalidatedTags: string[] } }>(
      `/api/admin/entities/banners/${props.bannerId}/publish`,
      { method: 'POST' }
    )
    successMessage.value = res.data.unchanged
      ? '草稿與已發佈內容一致，無需重複發佈'
      : `Banner 已發佈（失效緩存：${res.data.invalidatedTags.join('、')}）`
    await refreshRow(props.bannerId)
    emit('published', props.bannerId)
  } catch (err) {
    errorMessage.value = apiError(err, '發佈失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

function openMedia(apply: (url: string) => void) {
  mediaApply = apply
  mediaOpen.value = true
}
function onMediaSelect(url: string) {
  mediaApply?.(url)
  mediaApply = null
}

watch(
  () => [props.bannerId, props.position],
  () => {
    if (mounted) void load()
  }
)
onMounted(() => {
  mounted = true
  void load()
})
</script>

<template>
  <div class="bi">
    <div v-if="loading" class="ed-empty-hint">載入中…</div>
    <template v-else>
      <div v-if="errorMessage || fieldIssues.length" class="cms-errors">
        <span v-if="errorMessage">{{ errorMessage }}</span>
        <ul v-if="fieldIssues.length">
          <li v-for="(issue, i) in fieldIssues" :key="i">
            <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
          </li>
        </ul>
      </div>
      <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>

      <div v-if="banner" class="bi-status">
        <span class="cms-badge" :class="isPublished ? 'cms-badge--published' : 'cms-badge--draft'">
          {{ isPublished ? 'Banner 已發佈' : 'Banner 草稿' }}
        </span>
        <span class="bi-status-id">{{ banner.draft.position }} · v{{ banner.version }}</span>
      </div>

      <label class="cms-col">
        <span class="cms-label">位置</span>
        <select v-model="form.position" class="cms-select">
          <option v-for="p in BANNER_POSITIONS" :key="p.value" :value="p.value">{{ p.label }}</option>
        </select>
        <span class="cms-hint">{{ positionRatio }}</span>
      </label>

      <label class="cms-col">
        <span class="cms-label">標題</span>
        <input
          v-model="form.title"
          class="cms-input"
          type="text"
          maxlength="80"
          placeholder="Banner 標題（後台辨識 / 圖片 alt）"
        />
      </label>

      <div class="cms-field">
        <span class="cms-label">圖片</span>
        <div v-if="form.image" class="ed-cover" @click="openMedia(u => { form.image = u })">
          <img :src="form.image" alt="預覽" class="ed-cover-img" />
          <span class="ed-cover-edit">
            <UIcon name="i-lucide-image-plus" />
            <span>更換圖片</span>
          </span>
        </div>
        <button v-else class="ed-cover-empty" type="button" @click="openMedia(u => { form.image = u })">
          <UIcon name="i-lucide-image" />
          <span>從素材庫選擇圖片</span>
        </button>
        <div class="ed-cover-path">
          <input v-model="form.image" class="cms-input" type="text" placeholder="/images/carousel-1.webp" />
          <button class="cms-btn cms-btn--sm" type="button" @click="openMedia(u => { form.image = u })">
            素材庫
          </button>
        </div>
        <span class="cms-hint">建議直接從素材庫選擇；手填只接受 /images/… 站內路徑或 https:// 外鏈，中文檔名會顯示不出來</span>
      </div>

      <div class="cms-row">
        <label class="cms-col">
          <span class="cms-label">連結類型</span>
          <select v-model="form.linkType" class="cms-select">
            <option v-for="t in BANNER_LINK_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
        </label>
        <label class="cms-col">
          <span class="cms-label">連結目標</span>
          <input
            v-model="form.linkTarget"
            class="cms-input"
            type="text"
            placeholder="如 CR-GLG04 / guangdong / https://…"
          />
        </label>
      </div>

      <div class="cms-row">
        <label class="cms-col bi-sort">
          <span class="cms-label">排序</span>
          <input v-model.number="form.sort" class="cms-input" type="number" min="0" />
        </label>
        <label class="cms-col">
          <span class="cms-label">開始時間（香港時間）</span>
          <input v-model="form.startAt" class="cms-input" type="datetime-local" />
          <span class="cms-hint">留空表示立即生效</span>
        </label>
        <label class="cms-col">
          <span class="cms-label">結束時間（香港時間）</span>
          <input v-model="form.endAt" class="cms-input" type="datetime-local" />
          <span class="cms-hint">留空表示長期有效</span>
        </label>
      </div>

      <label class="cms-col">
        <span class="cms-label">啟用</span>
        <span class="cms-checkbox"><input v-model="form.enabled" type="checkbox" /> 顯示此 Banner</span>
      </label>

      <label class="cms-col">
        <span class="cms-label">備註（僅後台）</span>
        <input v-model="form.note" class="cms-input" type="text" maxlength="120" placeholder="可選" />
      </label>

      <p class="cms-hint">
        Banner 與首頁區塊分開儲存：這裡「儲存草稿」只影響後台預覽，需再按「發佈 Banner」才會在公開前台生效。
      </p>

      <div class="bi-foot">
        <button class="ed-btn ed-btn--primary" type="button" :disabled="busy" @click="submit">
          {{ busy ? '處理中…' : (bannerId ? '儲存草稿' : '建立草稿') }}
        </button>
        <button
          v-if="bannerId"
          class="ed-btn"
          type="button"
          :disabled="busy"
          @click="publish"
        >
          發佈 Banner
        </button>
        <button class="ed-btn" type="button" :disabled="busy" @click="emit('cancel')">取消</button>
      </div>
    </template>

    <EditorMediaPicker v-model:open="mediaOpen" @select="onMediaSelect" />
  </div>
</template>

<style scoped>
.bi {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 4px;
}
.bi .cms-col {
  flex: 1 1 100%;
  min-width: 0;
}
.bi .cms-field {
  margin-bottom: 0;
}
.bi-sort {
  flex: 0 0 96px;
}
.bi-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.bi-status-id {
  font-size: 11px;
  color: var(--cms-muted);
  font-variant-numeric: tabular-nums;
}
.bi-foot {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
