<script setup lang="ts">
/**
 * 全局設定（/admin/decor/global）：品牌、聯繫方式、社交連結、默認 SEO、價格免責聲明、攻略作者。
 * 数据存在 cms_modules.key='global'：草稿与已发布快照分离；
 * 「儲存草稿」只改 draft，「發佈」才前台生效（并失效 global 缓存标签）。
 */
import CategoryMappings from '~/components/admin/CategoryMappings.vue'

definePageMeta({ layout: 'admin' })
useHead({ title: '全局設定 | 旅遊360 CMS' })

interface Contact {
  id: string
  name: string
  type: 'phone' | 'whatsapp' | 'other'
  label: string
  number: string
  greeting: string
  icon: string | null
  sort: number
  enabled: boolean
}

interface Social {
  id: string
  name: string
  url: string
  icon: string | null
  sort: number
  enabled: boolean
}

interface GlobalDoc {
  brand: {
    name: string
    legalName: string
    email: string
    copyright: string
    /** 桌面版（頁首）Logo 路徑 */
    logo: string
    /** 桌面版 Logo 替代文字（alt），設定 Logo 後必填 */
    logoAlt: string
    /** 頁腳版 Logo 路徑（留空沿用桌面版） */
    footerLogo: string
    /** 頁腳版 Logo 替代文字（alt），設定頁腳版 Logo 後必填 */
    footerLogoAlt: string
    /** 旅行代理商牌照號碼：頁尾與結構化資料單獨使用，不混在版權文案裡（需求文檔 §7.2） */
    licenceNo: string
    /** 站點圖標（favicon）路徑 */
    favicon: string
  }
  contacts: Contact[]
  social: Social[]
  seoDefaults: { title: string; description: string }
  priceDisclaimer: string
  guideAuthor: { name: string; bio: string; since: string; posts: number }
}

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

function emptyDoc(): GlobalDoc {
  return {
    brand: {
      name: '',
      legalName: '',
      email: '',
      copyright: '',
      logo: '',
      logoAlt: '',
      footerLogo: '',
      footerLogoAlt: '',
      licenceNo: '',
      favicon: ''
    },
    contacts: [],
    social: [],
    seoDefaults: { title: '', description: '' },
    priceDisclaimer: '',
    guideAuthor: { name: '', bio: '', since: '', posts: 0 }
  }
}

/** 用默认结构补齐草稿，避免旧数据缺字段导致模板报错 */
function normalize(raw: unknown): GlobalDoc {
  const base = emptyDoc()
  const doc = (raw ?? {}) as Partial<GlobalDoc>
  return {
    brand: { ...base.brand, ...(doc.brand ?? {}) },
    contacts: Array.isArray(doc.contacts)
      ? doc.contacts.map((c, i) => ({
          id: c.id || `contact-${i}`,
          name: c.name || '',
          type: c.type || 'phone',
          label: c.label || '',
          number: c.number || '',
          greeting: c.greeting || '',
          icon: c.icon ?? null,
          sort: typeof c.sort === 'number' ? c.sort : i,
          enabled: c.enabled !== false
        }))
      : [],
    social: Array.isArray(doc.social)
      ? doc.social.map((s, i) => ({
          id: s.id || `social-${i}`,
          name: s.name || '',
          url: s.url || '',
          icon: s.icon ?? null,
          sort: typeof s.sort === 'number' ? s.sort : i,
          enabled: s.enabled !== false
        }))
      : [],
    seoDefaults: { ...base.seoDefaults, ...(doc.seoDefaults ?? {}) },
    priceDisclaimer: doc.priceDisclaimer || '',
    guideAuthor: { ...base.guideAuthor, ...(doc.guideAuthor ?? {}) }
  }
}

const form = ref<GlobalDoc>(emptyDoc())
const version = ref(0)
const publishedAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const snapshot = ref(JSON.stringify(emptyDoc()))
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
    const res = await $fetch<{ data: ModuleRow | null }>('/api/admin/modules/global')
    const row = res.data
    if (row) {
      const normalized = normalize(row.draft)
      form.value = normalized
      version.value = row.version
      publishedAt.value = row.publishedAt
      updatedAt.value = row.updatedAt
      snapshot.value = JSON.stringify(normalized)
    } else {
      const base = emptyDoc()
      form.value = base
      version.value = 0
      publishedAt.value = null
      snapshot.value = JSON.stringify(base)
    }
  } catch (err) {
    errorMessage.value = apiError(err, '載入全局設定失敗')
  } finally {
    loading.value = false
  }
}

function sortRows<T extends { sort: number }>(rows: T[]) {
  rows.forEach((row, index) => {
    row.sort = index
  })
}

function addContact() {
  form.value.contacts.push({
    id: `contact-${Date.now()}`,
    name: '',
    type: 'phone',
    label: '',
    number: '',
    greeting: '',
    icon: null,
    sort: form.value.contacts.length,
    enabled: true
  })
}

function removeContact(index: number) {
  form.value.contacts.splice(index, 1)
  sortRows(form.value.contacts)
}

function addSocial() {
  form.value.social.push({
    id: `social-${Date.now()}`,
    name: '',
    url: '',
    icon: null,
    sort: form.value.social.length,
    enabled: true
  })
}

function removeSocial(index: number) {
  form.value.social.splice(index, 1)
  sortRows(form.value.social)
}

/** 保存草稿；返回是否成功 */
async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>('/api/admin/modules/global', {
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
  // 有未保存修改或尚未初始化时，先保存草稿再发布
  if (version.value === 0 || dirty.value) {
    const saved = await saveDraft(false)
    if (!saved) return
  }
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{
      data: { unchanged: boolean; publishedAt: string; invalidatedTags: string[]; warnings: FieldIssue[] }
    }>('/api/admin/modules/global/publish', { method: 'POST' })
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
  if (!window.confirm('撤回後前台將不再顯示這份全局設定，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch('/api/admin/modules/global/retract', { method: 'POST' })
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
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">全局設定</h1>
      <div class="status">
        <span class="cms-badge" :class="isPublished ? 'cms-badge--published' : 'cms-badge--draft'">
          {{ isPublished ? '已發佈' : '未發佈' }}
        </span>
        <span v-if="dirty" class="dirty">有未儲存的修改</span>
      </div>
    </div>

    <div v-if="loading" class="cms-card cms-empty">載入中…</div>

    <template v-else>
      <div v-if="errorMessage" class="cms-errors">
        {{ errorMessage }}
        <ul v-if="fieldIssues.length">
          <li v-for="(issue, i) in fieldIssues" :key="i">
            <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
          </li>
        </ul>
      </div>
      <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>

      <nav class="global-anchor-nav" aria-label="全域設定分區">
        <a class="global-anchor" href="#basics">基本設定</a>
        <a class="global-anchor" href="#mappings">分類映射與標籤</a>
      </nav>

      <div id="basics" class="global-basics">
      <div class="cms-card">
        <div class="action-bar">
          <button class="cms-btn cms-btn--primary" :disabled="busy || !dirty" @click="saveDraft()">
            {{ busy ? '處理中…' : '儲存草稿' }}
          </button>
          <button class="cms-btn" :disabled="busy || (isPublished && !dirty)" @click="publish">
            發佈
          </button>
          <button class="cms-btn cms-btn--danger" :disabled="busy || !isPublished" @click="retract">
            撤回
          </button>
          <VersionHistory api-base="/api/admin/modules/global" :dirty="dirty" @rolled-back="load" />
          <SchedulePublish api-base="/api/admin/modules/global" :dirty="dirty" :before-schedule="() => saveDraft(false)" />
          <span class="meta">上次發佈：{{ fmtTime(publishedAt) }}　·　最近儲存：{{ fmtTime(updatedAt) }}</span>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">品牌資訊</h2>
        <div class="cms-row">
          <div class="cms-col cms-field">
            <label class="cms-label">品牌名稱</label>
            <input v-model="form.brand.name" class="cms-input" type="text" maxlength="80" />
          </div>
          <div class="cms-col cms-field">
            <label class="cms-label">法定名稱</label>
            <input v-model="form.brand.legalName" class="cms-input" type="text" maxlength="80" />
          </div>
        </div>
        <div class="cms-row">
          <div class="cms-col cms-field">
            <label class="cms-label">電郵</label>
            <input v-model="form.brand.email" class="cms-input" type="email" maxlength="120" />
          </div>
          <div class="cms-col cms-field">
            <label class="cms-label">站點圖標（Favicon）路徑</label>
            <input v-model="form.brand.favicon" class="cms-input" type="text" maxlength="255" placeholder="/favicon.ico" />
            <div class="cms-hint">留空時沿用預設 /favicon.ico。</div>
          </div>
        </div>

        <div class="cms-row">
          <div class="cms-col cms-field">
            <label class="cms-label">桌面版 Logo（頁首）路徑</label>
            <input
              v-model="form.brand.logo"
              class="cms-input"
              type="text"
              maxlength="255"
              placeholder="/images/travel-360-logo.webp"
            />
            <div class="cms-hint">可從媒體庫複製路徑貼上；留空時沿用預設 Logo。</div>
          </div>
          <div class="cms-col cms-field">
            <label class="cms-label">桌面版 Logo 替代文字（alt）<span class="req">*</span></label>
            <input
              v-model="form.brand.logoAlt"
              class="cms-input"
              type="text"
              maxlength="120"
              placeholder="如 旅遊360 Travel 360 · 灃順集團"
            />
            <div class="cms-hint">設定 Logo 後必填，用於讀屏與 SEO；未填不能發佈。</div>
          </div>
        </div>

        <div class="cms-row">
          <div class="cms-col cms-field">
            <label class="cms-label">頁腳版 Logo 路徑</label>
            <input
              v-model="form.brand.footerLogo"
              class="cms-input"
              type="text"
              maxlength="255"
              placeholder="留空沿用桌面版 Logo"
            />
            <div class="cms-hint">頁腳可單獨使用另一版本（如橫版／反白版）；留空沿用桌面版。</div>
          </div>
          <div class="cms-col cms-field">
            <label class="cms-label">頁腳版 Logo 替代文字（alt）</label>
            <input
              v-model="form.brand.footerLogoAlt"
              class="cms-input"
              type="text"
              maxlength="120"
              placeholder="設定頁腳版 Logo 後必填"
            />
            <div class="cms-hint">設定頁腳版 Logo 後必填，用於讀屏與 SEO。</div>
          </div>
        </div>

        <div class="cms-row">
          <div class="cms-col cms-field">
            <label class="cms-label">旅行代理商牌照號碼</label>
            <input v-model="form.brand.licenceNo" class="cms-input" type="text" maxlength="40" placeholder="如 354516" />
            <div class="cms-hint">頁尾與結構化資料（JSON-LD）單獨引用，不混在版權文案裡。</div>
          </div>
          <div class="cms-col cms-field">
            <label class="cms-label">版權文案</label>
            <input v-model="form.brand.copyright" class="cms-input" type="text" maxlength="120" />
          </div>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">聯繫方式</h2>
        <div v-if="!form.contacts.length" class="cms-empty">尚未設定聯繫方式</div>
        <div v-for="(c, index) in form.contacts" :key="c.id" class="row-card">
          <div class="cms-row">
            <div class="cms-col cms-field">
              <label class="cms-label">名稱</label>
              <input v-model="c.name" class="cms-input" type="text" maxlength="40" placeholder="如 WhatsApp 報名" />
            </div>
            <div class="cms-col cms-field small">
              <label class="cms-label">類型</label>
              <select v-model="c.type" class="cms-select">
                <option value="phone">電話（tel:）</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="other">其他</option>
              </select>
            </div>
            <div class="cms-col cms-field">
              <label class="cms-label">顯示文案</label>
              <input v-model="c.label" class="cms-input" type="text" maxlength="40" placeholder="如 2127 7577" />
            </div>
            <div class="cms-col cms-field">
              <label class="cms-label">號碼</label>
              <input v-model="c.number" class="cms-input" type="text" maxlength="30" placeholder="如 85267374688" />
            </div>
          </div>
          <div class="cms-row">
            <div v-if="c.type === 'whatsapp'" class="cms-col cms-field">
              <label class="cms-label">WhatsApp 預填問候語</label>
              <input v-model="c.greeting" class="cms-input" type="text" maxlength="80" placeholder="你好，我要諮詢" />
            </div>
            <div class="cms-col cms-field">
              <label class="cms-label">圖示路徑（可選）</label>
              <input v-model="c.icon" class="cms-input" type="text" maxlength="255" />
            </div>
            <div class="cms-col end">
              <label class="cms-checkbox">
                <input v-model="c.enabled" type="checkbox" />
                啟用
              </label>
              <button class="cms-btn cms-btn--sm cms-btn--danger" @click="removeContact(index)">刪除</button>
            </div>
          </div>
        </div>
        <button class="cms-btn" @click="addContact">＋ 新增聯繫方式</button>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">社交連結</h2>
        <div v-if="!form.social.length" class="cms-empty">尚未設定社交連結</div>
        <div v-for="(s, index) in form.social" :key="s.id" class="row-card">
          <div class="cms-row">
            <div class="cms-col cms-field">
              <label class="cms-label">名稱</label>
              <input v-model="s.name" class="cms-input" type="text" maxlength="40" placeholder="如 Facebook" />
            </div>
            <div class="cms-col cms-field wide">
              <label class="cms-label">網址</label>
              <input v-model="s.url" class="cms-input" type="url" maxlength="255" placeholder="https://..." />
            </div>
            <div class="cms-col cms-field">
              <label class="cms-label">圖示路徑（可選）</label>
              <input v-model="s.icon" class="cms-input" type="text" maxlength="255" />
            </div>
            <div class="cms-col end">
              <label class="cms-checkbox">
                <input v-model="s.enabled" type="checkbox" />
                啟用
              </label>
              <button class="cms-btn cms-btn--sm cms-btn--danger" @click="removeSocial(index)">刪除</button>
            </div>
          </div>
        </div>
        <button class="cms-btn" @click="addSocial">＋ 新增社交連結</button>
        <div class="cms-hint">停用或網址留空的社交連結不會在前台顯示，可避免出現 # 佔位連結。</div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">默認 SEO</h2>
        <div class="cms-field">
          <label class="cms-label">默認標題</label>
          <input v-model="form.seoDefaults.title" class="cms-input" type="text" maxlength="120" />
        </div>
        <div class="cms-field">
          <label class="cms-label">默認描述</label>
          <textarea v-model="form.seoDefaults.description" class="cms-textarea" maxlength="300" />
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">價格免責聲明</h2>
        <div class="cms-field">
          <textarea
            v-model="form.priceDisclaimer"
            class="cms-textarea"
            maxlength="500"
            placeholder="文案待業務方確認後由運營填寫；留空時前台不顯示免責聲明"
          />
          <div class="cms-hint">用於產品價格旁與頁腳顯示。未填寫時前台不渲染，不會出現空白佔位。</div>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">攻略作者</h2>
        <div class="cms-row">
          <div class="cms-col cms-field">
            <label class="cms-label">作者名稱</label>
            <input v-model="form.guideAuthor.name" class="cms-input" type="text" maxlength="60" />
          </div>
          <div class="cms-col cms-field small">
            <label class="cms-label">加入日期</label>
            <input v-model="form.guideAuthor.since" class="cms-input" type="text" maxlength="10" placeholder="YYYY-MM-DD" />
          </div>
          <div class="cms-col cms-field small">
            <label class="cms-label">文章數</label>
            <input v-model.number="form.guideAuthor.posts" class="cms-input" type="number" min="0" />
          </div>
        </div>
        <div class="cms-field">
          <label class="cms-label">作者簡介</label>
          <textarea v-model="form.guideAuthor.bio" class="cms-textarea" maxlength="200" />
        </div>
      </div>
      </div>

      <section id="mappings" class="global-mappings">
        <div class="global-mappings-head">
          <h2 class="cms-card-title">分類映射與標籤</h2>
          <p class="cms-hint">以下映射與標籤為字典／系統配置，儲存後即時生效（不走草稿與發佈流程）。</p>
        </div>
        <CategoryMappings />
      </section>
    </template>
  </div>
</template>

<style scoped>
.status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.req {
  margin-left: 2px;
  color: #dc2626;
}

.dirty {
  color: #b45309;
  font-size: 12px;
}

.action-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.meta {
  font-size: 12px;
  color: #6b7280;
  margin-left: 8px;
}

.row-card {
  border: 1px solid #f3f4f6;
  border-radius: 6px;
  padding: 12px 12px 4px;
  margin-bottom: 12px;
  background: #fafafa;
}

.cms-col.small {
  flex: 0 0 150px;
  min-width: 130px;
}

.cms-col.wide {
  flex: 2;
}

.global-anchor-nav {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.global-anchor {
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding: 0 12px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--cms-ink-soft);
  text-decoration: none;
  background: #fff;
  border: 1px solid var(--cms-line);
  border-radius: 999px;
  transition: var(--cms-transition);
}

.global-anchor:hover {
  color: var(--cms-brand-deep);
  border-color: var(--cms-brand);
  background: var(--cms-brand-soft);
}

#basics,
#mappings {
  scroll-margin-top: 82px;
}

.global-mappings {
  margin-top: 26px;
  padding-top: 22px;
  border-top: 1px solid var(--cms-line);
}

.global-mappings-head {
  margin-bottom: 14px;
}

.global-mappings-head .cms-card-title {
  margin-bottom: 4px;
  font-size: 15px;
}

.cms-col.end {
  flex: 0 0 auto;
  min-width: 120px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding-top: 22px;
}
</style>
