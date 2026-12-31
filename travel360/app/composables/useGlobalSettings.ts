/**
 * 全局設定（cms_modules.key='global'）的載入 / 存草稿 / 發佈 / 撤回共用邏輯。
 *
 * 「SEO 設置」與「WhatsApp 諮詢按鈕」兩個後台頁共用此 composable：
 * 兩者都需讀寫整份 global 文檔（只提交片段會覆蓋其他欄位），但各自只渲染
 * 與自己相關的卡片。資料落點與 /admin/decor/global 為同一份文檔、同一套版本鎖。
 */

export type ContactType = 'phone' | 'whatsapp' | 'other'

export interface GlobalContact {
  id: string
  name: string
  type: ContactType
  label: string
  number: string
  greeting: string
  icon: string | null
  sort: number
  enabled: boolean
}

export interface GlobalSocial {
  id: string
  name: string
  url: string
  icon: string | null
  sort: number
  enabled: boolean
}

export interface GlobalSeo {
  title: string
  description: string
  ogImage: string
  verification: string
}

export interface GlobalDoc {
  brand: {
    name: string
    legalName: string
    email: string
    copyright: string
    logo: string
    logoAlt: string
    footerLogo: string
    footerLogoAlt: string
    licenceNo: string
    favicon: string
  }
  contacts: GlobalContact[]
  social: GlobalSocial[]
  seoDefaults: GlobalSeo
  priceDisclaimer: string
  guideAuthor: { name: string; bio: string; since: string; posts: number }
}

export interface FieldIssue {
  level: string
  field: string
  message: string
}

interface ModuleRow {
  key: string
  draft: unknown
  published: unknown
  version: number
  publishedAt: string | null
  updatedAt: string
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
    seoDefaults: { title: '', description: '', ogImage: '', verification: '' },
    priceDisclaimer: '',
    guideAuthor: { name: '', bio: '', since: '', posts: 0 }
  }
}

/**
 * 用默认结构补齐草稿，避免旧数据缺字段导致模板报错。
 * 保留原始文档中未在此处声明的顶层字段（...doc），避免整份回写时静默丢失。
 */
function normalize(raw: unknown): GlobalDoc {
  const base = emptyDoc()
  const doc = (raw ?? {}) as Partial<GlobalDoc> & Record<string, unknown>
  return {
    ...doc,
    brand: { ...base.brand, ...(doc.brand ?? {}) },
    contacts: Array.isArray(doc.contacts)
      ? doc.contacts.map((c, i) => ({
          id: c.id || `contact-${i}`,
          name: c.name || '',
          type: (c.type || 'phone') as ContactType,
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

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

function extractIssues(err: unknown): FieldIssue[] {
  const data = (err as { data?: { error?: { fields?: FieldIssue[] } } })?.data
  return Array.isArray(data?.error?.fields) ? data!.error!.fields! : []
}

/** 手機號 → 純數字（WhatsApp / tel: 用），與服務端 repositories/global.ts 一致 */
export function contactDigits(value: string): string {
  return (value || '').replace(/\D/g, '')
}

/** 由號碼 + 問候語生成 WhatsApp 連結（與服務端一致，供後台即時預覽） */
export function whatsappHref(number: string, greeting: string): string {
  const digits = contactDigits(number)
  if (!digits) return ''
  return greeting
    ? `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`
    : `https://wa.me/${digits}`
}

export function useGlobalSettings() {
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

  function clearNotices() {
    errorMessage.value = ''
    fieldIssues.value = []
    successMessage.value = ''
  }

  /** 加载全局文档；silent=true 时不切「載入中」态（发布/撤回后的静默刷新，避免内容闪烁） */
  async function load(options: { silent?: boolean } = {}) {
    if (!options.silent) loading.value = true
    try {
      const res = await $fetch<{ data: ModuleRow | null }>('/api/admin/modules/global')
      const row = res.data
      const normalized = row ? normalize(row.draft) : emptyDoc()
      form.value = normalized
      version.value = row?.version ?? 0
      publishedAt.value = row?.publishedAt ?? null
      updatedAt.value = row?.updatedAt ?? null
      snapshot.value = JSON.stringify(normalized)
    } catch (err) {
      errorMessage.value = apiError(err, '載入全局設定失敗')
    } finally {
      loading.value = false
    }
  }

  /** 储存草稿；返回是否成功 */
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
      await load({ silent: true })
    } catch (err) {
      errorMessage.value = apiError(err, '發佈失敗')
      fieldIssues.value = extractIssues(err)
    } finally {
      busy.value = false
    }
  }

  async function retract() {
    if (!window.confirm('撤回後前台將不再套用這份全局設定，確定撤回？')) return
    busy.value = true
    clearNotices()
    try {
      await $fetch('/api/admin/modules/global/retract', { method: 'POST' })
      successMessage.value = '已撤回（前台不再套用已發佈版本）'
      await load({ silent: true })
    } catch (err) {
      errorMessage.value = apiError(err, '撤回失敗')
    } finally {
      busy.value = false
    }
  }

  return {
    form,
    version,
    publishedAt,
    updatedAt,
    loading,
    busy,
    errorMessage,
    fieldIssues,
    successMessage,
    dirty,
    isPublished,
    load,
    saveDraft,
    publish,
    retract
  }
}

/** 後台時間顯示統一使用香港時間 YYYY-MM-DD HH:mm（見需求文檔 §6.2） */
export function formatHkTime(value: string | null): string {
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
