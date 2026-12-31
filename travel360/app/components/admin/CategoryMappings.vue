<script setup lang="ts">
/**
 * 分類映射與標籤（嵌入在 /admin/decor/global 全局設定頁內）。
 *   - 產品類型 → 網站分類映射：老系統的產品類型（source_value）人工映射到網站分類 key，
 *     未映射的產品在後台標「未映射」，不進前台分類列表。
 *   - 分類字典：網站分類 / 服務標籤 / 目的地標籤 / 攻略標籤，未啟用的標籤不進前台。
 * 兩者皆為「字典 / 系統配置」，改動即時生效；維護操作需 settings.manage（最高管理員）。
 */
interface MappingRow {
  id: number
  sourceValue: string
  websiteCategoryKey: string
  websiteCategoryName: string | null
  enabled: boolean
  note: string | null
  tourCount: number
}

interface CategoryOption {
  key: string
  name: string
}

interface TaxonomyRow {
  id: string
  type: string
  key: string
  name: string
  nameEn: string | null
  sort: number
  enabled: boolean
  tourCount: number
}

interface FieldIssue {
  level: string
  field: string
  message: string
}

const TAXONOMY_TYPES = [
  { value: 'website_category', label: '網站分類' },
  { value: 'service_tag', label: '服務標籤' },
  { value: 'destination_tag', label: '目的地標籤' },
  { value: 'guide_tag', label: '攻略標籤' }
] as const

const TYPE_LABELS: Record<string, string> = Object.fromEntries(
  TAXONOMY_TYPES.map(t => [t.value, t.label])
)

// 權限（維護操作需 settings.manage；無權限時隱藏表單與操作）
const canManage = ref(false)

// 共用提示
const errorMessage = ref('')
const message = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const busy = ref(false)

// 映射
const mappings = ref<MappingRow[]>([])
const categories = ref<CategoryOption[]>([])
const mappingsLoading = ref(false)
const mappingFormOpen = ref(false)
const mappingEditingId = ref<number | null>(null)
const mappingForm = reactive({
  sourceValue: '',
  websiteCategoryKey: '',
  enabled: true,
  note: ''
})

// 標籤
const taxonomies = ref<TaxonomyRow[]>([])
const taxonomiesLoading = ref(false)
const taxonomyType = ref<string>(TAXONOMY_TYPES[0].value)
const taxonomyFormOpen = ref(false)
const taxonomyEditingId = ref<string | null>(null)
const taxonomyForm = reactive({
  type: TAXONOMY_TYPES[0].value as string,
  key: '',
  name: '',
  nameEn: '',
  sort: 0,
  enabled: true
})

const filteredTaxonomies = computed(() => taxonomies.value.filter(t => t.type === taxonomyType.value))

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

async function loadMe() {
  try {
    const res = await $fetch<{ permissions: string[] }>('/api/admin/auth/me')
    canManage.value = Array.isArray(res.permissions) && res.permissions.includes('settings.manage')
  } catch {
    canManage.value = false
  }
}

async function loadMappings() {
  mappingsLoading.value = true
  try {
    const res = await $fetch<{ data: { items: MappingRow[]; categories: CategoryOption[] } }>('/api/admin/tours/mappings')
    mappings.value = res.data.items
    categories.value = res.data.categories
  } catch (err) {
    errorMessage.value = apiError(err, '載入映射失敗')
  } finally {
    mappingsLoading.value = false
  }
}

async function loadTaxonomies() {
  taxonomiesLoading.value = true
  try {
    const res = await $fetch<{ data: { items: TaxonomyRow[] } }>('/api/admin/tours/taxonomies')
    taxonomies.value = res.data.items
  } catch (err) {
    errorMessage.value = apiError(err, '載入標籤失敗')
  } finally {
    taxonomiesLoading.value = false
  }
}

// ---------------------------------------------------------------------------
// 映射：新增 / 編輯 / 刪除 / 啟停
// ---------------------------------------------------------------------------

function openMappingCreate() {
  clearNotices()
  mappingEditingId.value = null
  mappingForm.sourceValue = ''
  mappingForm.websiteCategoryKey = categories.value[0]?.key || ''
  mappingForm.enabled = true
  mappingForm.note = ''
  mappingFormOpen.value = true
}

function openMappingEdit(row: MappingRow) {
  clearNotices()
  mappingEditingId.value = row.id
  mappingForm.sourceValue = row.sourceValue
  mappingForm.websiteCategoryKey = row.websiteCategoryKey
  mappingForm.enabled = row.enabled
  mappingForm.note = row.note || ''
  mappingFormOpen.value = true
}

function closeMappingForm() {
  mappingFormOpen.value = false
  mappingEditingId.value = null
}

async function submitMapping() {
  busy.value = true
  clearNotices()
  const body = {
    sourceValue: mappingForm.sourceValue.trim(),
    websiteCategoryKey: mappingForm.websiteCategoryKey,
    enabled: mappingForm.enabled,
    note: mappingForm.note.trim() || null
  }
  try {
    if (mappingEditingId.value) {
      await $fetch(`/api/admin/tours/mappings/${mappingEditingId.value}`, { method: 'PATCH', body })
      message.value = '映射已更新'
    } else {
      await $fetch('/api/admin/tours/mappings', { method: 'POST', body })
      message.value = '映射已新增'
    }
    closeMappingForm()
    await loadMappings()
  } catch (err) {
    errorMessage.value = apiError(err, '儲存失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function toggleMapping(row: MappingRow) {
  clearNotices()
  try {
    await $fetch(`/api/admin/tours/mappings/${row.id}`, {
      method: 'PATCH',
      body: {
        sourceValue: row.sourceValue,
        websiteCategoryKey: row.websiteCategoryKey,
        enabled: !row.enabled,
        note: row.note
      }
    })
    row.enabled = !row.enabled
    message.value = row.enabled ? '已啟用' : '已停用'
  } catch (err) {
    errorMessage.value = apiError(err, '操作失敗')
  }
}

async function removeMapping(row: MappingRow) {
  if (!window.confirm(`確定刪除「${row.sourceValue}」的映射？刪除後該來源類型將回到「未映射」。`)) return
  clearNotices()
  try {
    await $fetch(`/api/admin/tours/mappings/${row.id}`, { method: 'DELETE' })
    message.value = '映射已刪除'
    if (mappingEditingId.value === row.id) closeMappingForm()
    await loadMappings()
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
  }
}

// ---------------------------------------------------------------------------
// 標籤：新增 / 編輯 / 刪除 / 啟停
// ---------------------------------------------------------------------------

function openTaxonomyCreate() {
  clearNotices()
  taxonomyEditingId.value = null
  taxonomyForm.type = taxonomyType.value
  taxonomyForm.key = ''
  taxonomyForm.name = ''
  taxonomyForm.nameEn = ''
  taxonomyForm.sort = 0
  taxonomyForm.enabled = true
  taxonomyFormOpen.value = true
}

function openTaxonomyEdit(row: TaxonomyRow) {
  clearNotices()
  taxonomyEditingId.value = row.id
  taxonomyForm.type = row.type
  taxonomyForm.key = row.key
  taxonomyForm.name = row.name
  taxonomyForm.nameEn = row.nameEn || ''
  taxonomyForm.sort = row.sort
  taxonomyForm.enabled = row.enabled
  taxonomyFormOpen.value = true
}

function closeTaxonomyForm() {
  taxonomyFormOpen.value = false
  taxonomyEditingId.value = null
}

async function submitTaxonomy() {
  busy.value = true
  clearNotices()
  try {
    if (taxonomyEditingId.value) {
      await $fetch(`/api/admin/tours/taxonomies/${taxonomyEditingId.value}`, {
        method: 'PATCH',
        body: {
          key: taxonomyForm.key.trim(),
          name: taxonomyForm.name.trim(),
          nameEn: taxonomyForm.nameEn.trim() || null,
          sort: taxonomyForm.sort,
          enabled: taxonomyForm.enabled
        }
      })
      message.value = '標籤已更新'
    } else {
      await $fetch('/api/admin/tours/taxonomies', {
        method: 'POST',
        body: {
          type: taxonomyForm.type,
          key: taxonomyForm.key.trim(),
          name: taxonomyForm.name.trim(),
          nameEn: taxonomyForm.nameEn.trim() || null,
          sort: taxonomyForm.sort,
          enabled: taxonomyForm.enabled
        }
      })
      message.value = '標籤已新增'
    }
    closeTaxonomyForm()
    await loadTaxonomies()
  } catch (err) {
    errorMessage.value = apiError(err, '儲存失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function toggleTaxonomy(row: TaxonomyRow) {
  clearNotices()
  try {
    await $fetch(`/api/admin/tours/taxonomies/${row.id}`, {
      method: 'PATCH',
      body: { enabled: !row.enabled }
    })
    row.enabled = !row.enabled
    message.value = row.enabled ? '已啟用' : '已停用'
  } catch (err) {
    errorMessage.value = apiError(err, '操作失敗')
  }
}

async function removeTaxonomy(row: TaxonomyRow) {
  if (!window.confirm(`確定刪除標籤「${row.name}」？仍被旅行團引用時將無法刪除，可改為停用。`)) return
  clearNotices()
  try {
    await $fetch(`/api/admin/tours/taxonomies/${row.id}`, { method: 'DELETE' })
    message.value = '標籤已刪除'
    if (taxonomyEditingId.value === row.id) closeTaxonomyForm()
    await loadTaxonomies()
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
  }
}

onMounted(() => {
  loadMe()
  loadMappings()
  loadTaxonomies()
})
</script>

<template>
  <div class="cat-mappings">
    <div v-if="!canManage" class="cms-alert cms-alert--info">
      目前帳號僅可檢視；新增 / 修改 / 刪除需要「最高管理員」權限。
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

    <!-- 產品類型 → 網站分類映射 -->
    <div class="cms-card">
      <div class="cms-card-head">
        <h2 class="cms-card-title">產品類型 → 網站分類映射</h2>
        <button v-if="canManage" class="cms-btn cms-btn--primary cms-btn--sm" @click="openMappingCreate">＋ 新增映射</button>
      </div>
      <p class="cms-hint">
        來源產品類型取自老系統；未建立映射的產品在後台標「未映射」，不會顯示在前台對應分類。
      </p>

      <div v-if="mappingFormOpen && canManage" class="inline-form">
        <h3 class="sub-title">{{ mappingEditingId ? '編輯映射' : '新增映射' }}</h3>
        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">來源產品類型（source_value）</span>
            <input v-model="mappingForm.sourceValue" class="cms-input" type="text" maxlength="128" placeholder="如 GROUP_TOUR" />
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">網站分類</span>
            <select v-model="mappingForm.websiteCategoryKey" class="cms-select">
              <option value="" disabled>請選擇網站分類</option>
              <option v-for="c in categories" :key="c.key" :value="c.key">{{ c.name }}（{{ c.key }}）</option>
            </select>
            <span v-if="!categories.length" class="cms-hint">尚無網站分類，請先於下方新增「網站分類」標籤。</span>
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">備註（可選）</span>
            <input v-model="mappingForm.note" class="cms-input" type="text" maxlength="255" />
          </label>
          <div class="cms-col end">
            <label class="cms-checkbox">
              <input v-model="mappingForm.enabled" type="checkbox" />
              啟用
            </label>
          </div>
        </div>
        <div class="form-btns">
          <button class="cms-btn cms-btn--primary" :disabled="busy" @click="submitMapping">
            {{ busy ? '儲存中…' : '儲存' }}
          </button>
          <button class="cms-btn" :disabled="busy" @click="closeMappingForm">取消</button>
        </div>
      </div>

      <div v-if="mappingsLoading" class="cms-empty">載入中…</div>
      <div v-else-if="!mappings.length" class="cms-empty">尚未建立任何映射。</div>
      <div v-else class="table-wrap">
        <table class="cms-table">
          <thead>
            <tr>
              <th>來源產品類型</th>
              <th>網站分類</th>
              <th>命中產品數</th>
              <th>狀態</th>
              <th>備註</th>
              <th v-if="canManage" class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in mappings" :key="row.id">
              <td><code>{{ row.sourceValue }}</code></td>
              <td>
                <template v-if="row.websiteCategoryName">{{ row.websiteCategoryName }}</template>
                <code v-else>{{ row.websiteCategoryKey }}</code>
              </td>
              <td>{{ row.tourCount }}</td>
              <td>
                <span class="cms-badge" :class="row.enabled ? 'cms-badge--published' : 'cms-badge--muted'">
                  {{ row.enabled ? '已啟用' : '已停用' }}
                </span>
              </td>
              <td>{{ row.note || '—' }}</td>
              <td v-if="canManage" class="col-actions">
                <div class="row-ops">
                  <button class="cms-btn cms-btn--sm" @click="toggleMapping(row)">{{ row.enabled ? '停用' : '啟用' }}</button>
                  <button class="cms-btn cms-btn--sm" @click="openMappingEdit(row)">編輯</button>
                  <button class="cms-btn cms-btn--sm cms-btn--danger" @click="removeMapping(row)">刪除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 分類字典 -->
    <div class="cms-card">
      <div class="cms-card-head">
        <h2 class="cms-card-title">分類字典與標籤</h2>
        <button v-if="canManage" class="cms-btn cms-btn--primary cms-btn--sm" @click="openTaxonomyCreate">＋ 新增標籤</button>
      </div>

      <div class="type-tabs">
        <button
          v-for="t in TAXONOMY_TYPES"
          :key="t.value"
          class="cms-btn cms-btn--sm"
          :class="{ 'is-active': taxonomyType === t.value }"
          @click="taxonomyType = t.value"
        >
          {{ t.label }}
        </button>
      </div>

      <div v-if="taxonomyFormOpen && canManage" class="inline-form">
        <h3 class="sub-title">{{ taxonomyEditingId ? '編輯標籤' : '新增標籤' }}</h3>
        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">類型</span>
            <select v-model="taxonomyForm.type" class="cms-select" :disabled="!!taxonomyEditingId">
              <option v-for="t in TAXONOMY_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
            </select>
            <span v-if="taxonomyEditingId" class="cms-hint">類型不可修改。</span>
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">Key</span>
            <input v-model="taxonomyForm.key" class="cms-input" type="text" maxlength="64" placeholder="小寫字母、數字與連字號，如 guangdong" />
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">名稱</span>
            <input v-model="taxonomyForm.name" class="cms-input" type="text" maxlength="128" placeholder="如 廣東短線" />
          </label>
        </div>
        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">英文名稱（可選）</span>
            <input v-model="taxonomyForm.nameEn" class="cms-input" type="text" maxlength="128" />
          </label>
          <label class="cms-col cms-field small">
            <span class="cms-label">排序</span>
            <input v-model.number="taxonomyForm.sort" class="cms-input" type="number" min="0" max="9999" />
            <span class="cms-hint">越小越靠前</span>
          </label>
          <div class="cms-col end">
            <label class="cms-checkbox">
              <input v-model="taxonomyForm.enabled" type="checkbox" />
              啟用
            </label>
          </div>
        </div>
        <div class="form-btns">
          <button class="cms-btn cms-btn--primary" :disabled="busy" @click="submitTaxonomy">
            {{ busy ? '儲存中…' : '儲存' }}
          </button>
          <button class="cms-btn" :disabled="busy" @click="closeTaxonomyForm">取消</button>
        </div>
      </div>

      <div v-if="taxonomiesLoading" class="cms-empty">載入中…</div>
      <div v-else-if="!filteredTaxonomies.length" class="cms-empty">此類型尚無標籤。</div>
      <div v-else class="table-wrap">
        <table class="cms-table">
          <thead>
            <tr>
              <th>類型</th>
              <th>Key</th>
              <th>名稱</th>
              <th>英文名稱</th>
              <th>排序</th>
              <th>引用團數</th>
              <th>狀態</th>
              <th v-if="canManage" class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in filteredTaxonomies" :key="row.id">
              <td>{{ TYPE_LABELS[row.type] || row.type }}</td>
              <td><code>{{ row.key }}</code></td>
              <td>{{ row.name }}</td>
              <td>{{ row.nameEn || '—' }}</td>
              <td>{{ row.sort }}</td>
              <td>{{ row.tourCount }}</td>
              <td>
                <span class="cms-badge" :class="row.enabled ? 'cms-badge--published' : 'cms-badge--muted'">
                  {{ row.enabled ? '已啟用' : '已停用' }}
                </span>
              </td>
              <td v-if="canManage" class="col-actions">
                <div class="row-ops">
                  <button class="cms-btn cms-btn--sm" @click="toggleTaxonomy(row)">{{ row.enabled ? '停用' : '啟用' }}</button>
                  <button class="cms-btn cms-btn--sm" @click="openTaxonomyEdit(row)">編輯</button>
                  <button class="cms-btn cms-btn--sm cms-btn--danger" @click="removeTaxonomy(row)">刪除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cms-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.inline-form {
  margin: 14px 0;
  padding: 14px;
  background: #f9fafb;
  border: 1px solid #eceef1;
  border-radius: 8px;
}

.sub-title {
  margin: 0 0 10px;
  font-size: 13.5px;
  font-weight: 600;
  color: #111827;
}

.cms-col.small {
  flex: 0 0 130px;
  min-width: 110px;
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

.type-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin: 10px 0 14px;
}

.type-tabs .cms-btn.is-active {
  color: #fff;
  background: var(--cms-brand);
  border-color: var(--cms-brand);
}

.table-wrap {
  overflow-x: auto;
}

.col-actions {
  white-space: nowrap;
}

.row-ops {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

code {
  padding: 2px 6px;
  font-size: 12px;
  background: #f3f4f6;
  border-radius: 4px;
}
</style>
