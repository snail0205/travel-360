<script setup lang="ts">
/**
 * 站內搜索配置編輯器（模組 key='search'，需求文檔 §12 P1）。
 * - 設定前台站內搜索：開關、佔位文案、每頁結果數、各內容範圍的啟用與權重、熱門詞、同義詞。
 * - 整份走模組 pipeline：儲存只寫草稿，發佈整份生效，撤回則前台不再套用（沿用模組統一流程）。
 * - 型別與默認值見 shared/cms/search.ts，前台公開接口 /api/public/search 直接消費此配置。
 */
import {
  SEARCH_PAGE_SIZE_MAX,
  SEARCH_PAGE_SIZE_MIN,
  createSearchConfigDoc,
  normalizeSearchConfig,
  type SearchConfigDoc,
  type SearchScopeConfig,
  type SearchSynonym
} from '~~/shared/cms/search'

interface ModuleRow {
  key: string
  draft: unknown
  published: unknown
  version: number
  publishedAt: string | null
  updatedAt: string
}

interface FieldIssue {
  level: string
  field: string
  message: string
}

const form = ref<SearchConfigDoc>(createSearchConfigDoc())
const version = ref(0)
const publishedAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const snapshot = ref(JSON.stringify(createSearchConfigDoc()))
const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const successMessage = ref('')

const dirty = computed(() => JSON.stringify(form.value) !== snapshot.value)
const isPublished = computed(() => !!publishedAt.value)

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

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: ModuleRow | null }>('/api/admin/modules/search')
    const normalized = normalizeSearchConfig(res.data?.draft)
    form.value = normalized
    version.value = res.data?.version ?? 0
    publishedAt.value = res.data?.publishedAt ?? null
    updatedAt.value = res.data?.updatedAt ?? null
    snapshot.value = JSON.stringify(normalized)
  } catch (err) {
    errorMessage.value = apiError(err, '載入站內搜索配置失敗')
  } finally {
    loading.value = false
  }
}

function addHotKeyword() {
  form.value.hotKeywords.push('')
}
function removeHotKeyword(index: number) {
  form.value.hotKeywords.splice(index, 1)
}
function addSynonym() {
  form.value.synonyms.push({ term: '', expansions: [] })
}
function removeSynonym(index: number) {
  form.value.synonyms.splice(index, 1)
}
/** 同義詞展開詞：輸入框以空格 / 逗號 / 頓號分隔，轉為陣列保存 */
function setExpansions(syn: SearchSynonym, value: string) {
  syn.expansions = value.split(/[\s,，、]+/).map(s => s.trim()).filter(Boolean)
}
function toggleScope(scope: SearchScopeConfig) {
  scope.enabled = !scope.enabled
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>('/api/admin/modules/search', {
      method: 'PATCH',
      body: { version: version.value, draft: form.value }
    })
    version.value = res.data.version
    updatedAt.value = res.data.updatedAt
    snapshot.value = JSON.stringify(form.value)
    if (showMessage) successMessage.value = `草稿已儲存（版本 ${version.value}）`
    return true
  } catch (err) {
    errorMessage.value = apiError(err, '儲存草稿失敗')
    fieldIssues.value = extractIssues(err)
    return false
  } finally {
    busy.value = false
  }
}

async function publish() {
  if (version.value === 0 || dirty.value) {
    const saved = await saveDraft(false)
    if (!saved) return
  }
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{
      data: { unchanged: boolean; invalidatedTags: string[]; warnings: FieldIssue[] }
    }>('/api/admin/modules/search/publish', { method: 'POST' })
    if (res.data.unchanged) {
      successMessage.value = '草稿與已發佈內容一致，無需重複發佈'
    } else {
      successMessage.value = `已發佈（失效緩存標籤：${res.data.invalidatedTags.join('、')}）`
      if (res.data.warnings?.length) fieldIssues.value = res.data.warnings
    }
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '發佈失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function retract() {
  if (!window.confirm('撤回後前台站內搜索將不再套用這份配置，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch('/api/admin/modules/search/retract', { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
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
  <div class="module-editor">
    <div class="bar">
      <div class="status">
        <span class="cms-badge" :class="isPublished ? 'cms-badge--published' : 'cms-badge--draft'">
          {{ isPublished ? '已發佈' : '未發佈' }}
        </span>
        <span v-if="dirty" class="dirty">有未儲存的修改</span>
        <span class="meta">上次發佈：{{ fmtTime(publishedAt) }}　·　最近儲存：{{ fmtTime(updatedAt) }}</span>
      </div>
      <div class="ops">
        <button class="cms-btn cms-btn--primary" :disabled="busy || !dirty" @click="saveDraft()">
          {{ busy ? '處理中…' : '儲存草稿' }}
        </button>
        <button class="cms-btn" :disabled="busy || (isPublished && !dirty)" @click="publish">發佈</button>
        <button class="cms-btn cms-btn--danger" :disabled="busy || !isPublished" @click="retract">撤回</button>
        <VersionHistory api-base="/api/admin/modules/search" :dirty="dirty" @rolled-back="load" />
        <SchedulePublish api-base="/api/admin/modules/search" :dirty="dirty" :before-schedule="() => saveDraft(false)" />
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
    <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>
    <div v-if="loading" class="cms-card cms-empty">載入中…</div>

    <template v-else>
      <div class="cms-card">
        <h2 class="cms-card-title">基本設定</h2>
        <label class="cms-checkbox">
          <input v-model="form.enabled" type="checkbox" />
          啟用站內搜索（關閉後前台搜索接口不再返回結果）
        </label>
        <div class="cms-field">
          <label class="cms-label">搜索框佔位文案</label>
          <input v-model="form.placeholder" class="cms-input" type="text" maxlength="60" placeholder="如 搜尋行程、目的地、攻略…" />
        </div>
        <div class="cms-field">
          <label class="cms-label">每頁結果數</label>
          <input
            v-model.number="form.pageSize"
            class="cms-input page-size"
            type="number"
            :min="SEARCH_PAGE_SIZE_MIN"
            :max="SEARCH_PAGE_SIZE_MAX"
          />
          <div class="cms-hint">範圍 {{ SEARCH_PAGE_SIZE_MIN }}–{{ SEARCH_PAGE_SIZE_MAX }}，前台預設以此分頁。</div>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">搜索範圍與權重</h2>
        <div class="cms-hint">勾選納入搜索的內容類型；權重越大結果越靠前（同分時按此處順序）。</div>
        <table class="scope-table">
          <thead>
            <tr>
              <th>納入</th>
              <th>內容範圍</th>
              <th>排序權重</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="scope in form.scopes" :key="scope.type">
              <td>
                <input :checked="scope.enabled" type="checkbox" @change="toggleScope(scope)" />
              </td>
              <td>{{ scope.label }}</td>
              <td>
                <input v-model.number="scope.weight" class="cms-input weight" type="number" min="0" max="999" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">熱門搜索詞</h2>
        <div class="cms-hint">供前台在搜索框下方展示的推薦詞。</div>
        <div v-for="(kw, index) in form.hotKeywords" :key="index" class="row-line">
          <input v-model="form.hotKeywords[index]" class="cms-input" type="text" maxlength="30" placeholder="如 東京" />
          <button class="cms-btn cms-btn--sm cms-btn--danger" @click="removeHotKeyword(index)">刪除</button>
        </div>
        <button class="cms-btn cms-btn--sm" @click="addHotKeyword">＋ 新增熱詞</button>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">同義詞 / 別名</h2>
        <div class="cms-hint">當關鍵詞包含「觸發詞」時，一併用「展開詞」檢索。例如 觸發詞「日本」→ 展開詞「東京 大阪 北海道」。</div>
        <div v-for="(syn, index) in form.synonyms" :key="index" class="syn-row">
          <input v-model="syn.term" class="cms-input syn-term" type="text" maxlength="30" placeholder="觸發詞" />
          <input
            class="cms-input syn-exp"
            type="text"
            :value="syn.expansions.join(' ')"
            placeholder="展開詞，以空格或逗號分隔"
            @input="setExpansions(syn, ($event.target as HTMLInputElement).value)"
          />
          <button class="cms-btn cms-btn--sm cms-btn--danger" @click="removeSynonym(index)">刪除</button>
        </div>
        <button class="cms-btn cms-btn--sm" @click="addSynonym">＋ 新增同義詞</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.dirty {
  color: #b45309;
  font-size: 12px;
}

.meta {
  font-size: 12px;
  color: #6b7280;
}

.ops {
  display: flex;
  gap: 8px;
}

.page-size {
  width: 120px;
}

.scope-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 8px;
}

.scope-table th,
.scope-table td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid #eceef1;
  font-size: 13px;
}

.scope-table th {
  color: #6b7280;
  font-weight: 500;
}

.weight {
  width: 100px;
}

.row-line,
.syn-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.syn-term {
  width: 180px;
}

.syn-exp {
  flex: 1;
}
</style>
