/**
 * SEO / GEO 工作台（cms_modules.key='seo'）的載入 / 存草稿 / 發佈 / 撤回與體檢資料。
 *
 * 體檢資料（/api/admin/seo/overview）由後端從既有內容即時計算，
 * 前方只負責載入、刷新與把「已標記處理」的問題從待辦中過濾。
 */

import {
  createSeoConfig,
  normalizeSeoConfig,
  type SeoConfig
} from '~~/shared/cms/seo'

export type SeoViewKey = 'overview' | 'serp' | 'entities' | 'schema' | 'crawling' | 'audit'

/** SEO / GEO 設置的基礎路徑；6 個子功能各自掛在此路徑下的獨立路由。 */
export const SEO_BASE_PATH = '/admin/system/seo'

export const SEO_VIEWS: { key: SeoViewKey; slug: string; label: string }[] = [
  { key: 'overview', slug: 'overview', label: '總覽與體檢' },
  { key: 'serp', slug: 'serp-basics', label: '基礎與 SERP 呈現' },
  { key: 'entities', slug: 'content-entities', label: '內容與實體規則' },
  { key: 'schema', slug: 'schema-geo', label: '結構化與 GEO 源' },
  { key: 'crawling', slug: 'crawling-geo', label: '抓取與引用監測' },
  { key: 'audit', slug: 'audit', label: '問題審計' }
]

/** 取得某個視圖對應的完整子頁面路由路徑。 */
export function seoPath(key: SeoViewKey): string {
  const view = SEO_VIEWS.find(item => item.key === key)
  return `${SEO_BASE_PATH}/${view?.slug ?? 'overview'}`
}

export interface SeoAuditIssue {
  id: string
  severity: 'critical' | 'warning' | 'geo'
  title: string
  type: string
  count: number
  urls: string[]
  reason: string
  fix: string
}

export interface SeoOverview {
  siteUrl: string
  generatedAt: string
  metrics: {
    indexed: number
    indexedThisMonth: number
    metaTotal: number
    metaFilled: number
    metaPct: number
    geoTotal: number
    geoFilled: number
    geoPct: number
  }
  counts: {
    sitemapEntries: number
    redirects: number
    llmsEntries: number
  }
  coverage: {
    ogTotal: number
    ogCovered: number
    ogPct: number
  }
  schemaTypes: {
    key: string
    label: string
    schema: string
    fields: string
    status: string
    ok: boolean
  }[]
  issues: SeoAuditIssue[]
  defaults: {
    siteName: string
    homeTitle: string
    homeDescription: string
    orgName: string
    orgLicense: string
    orgPhone: string
    ogImage: string
    verification: string
    llmsDefault: string
    robotsDefault: string
  }
}

export interface SeoFieldIssue {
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

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

function extractIssues(err: unknown): SeoFieldIssue[] {
  const data = (err as { data?: { error?: { fields?: SeoFieldIssue[] } } })?.data
  return Array.isArray(data?.error?.fields) ? data!.error!.fields! : []
}

/** 模組尚未建立時：把全局設定與系統自動生成內容帶入初始表單（仍可修改後再儲存） */
function seedFromDefaults(defaults: SeoOverview['defaults']): SeoConfig {
  const base = createSeoConfig()
  return {
    ...base,
    basics: {
      ...base.basics,
      siteName: defaults.siteName,
      homeTitle: defaults.homeTitle,
      homeDescription: defaults.homeDescription
    },
    schema: {
      ...base.schema,
      orgName: defaults.orgName,
      orgLicense: defaults.orgLicense,
      orgPhone: defaults.orgPhone,
      ogImage: defaults.ogImage,
      ogTitle: defaults.homeTitle,
      ogDescription: defaults.homeDescription
    },
    llms: {
      ...base.llms,
      content: defaults.llmsDefault
    },
    crawling: {
      ...base.crawling,
      verifications: { ...base.crawling.verifications, gsc: defaults.verification },
      robots: defaults.robotsDefault
    }
  }
}

export function useSeoConfig() {
  const form = ref<SeoConfig>(createSeoConfig())
  const overview = ref<SeoOverview | null>(null)
  const version = ref(0)
  const publishedAt = ref<string | null>(null)
  const updatedAt = ref<string | null>(null)
  const snapshot = ref(JSON.stringify(createSeoConfig()))
  const loading = ref(true)
  const overviewLoading = ref(false)
  const busy = ref(false)
  const errorMessage = ref('')
  const fieldIssues = ref<SeoFieldIssue[]>([])
  const successMessage = ref('')

  const dirty = computed(() => JSON.stringify(form.value) !== snapshot.value)
  const isPublished = computed(() => !!publishedAt.value)

  function clearNotices() {
    errorMessage.value = ''
    fieldIssues.value = []
    successMessage.value = ''
  }

  async function fetchOverview(silent = false) {
    if (!silent) overviewLoading.value = true
    try {
      const res = await $fetch<{ data: SeoOverview }>('/api/admin/seo/overview')
      overview.value = res.data
      return res.data
    } catch (err) {
      if (!silent) errorMessage.value = apiError(err, '載入 SEO 體檢資料失敗')
      return null
    } finally {
      overviewLoading.value = false
    }
  }

  async function load() {
    loading.value = true
    try {
      const [moduleRes, overviewData] = await Promise.all([
        $fetch<{ data: ModuleRow | null }>('/api/admin/modules/seo'),
        fetchOverview(true)
      ])
      const row = moduleRes.data
      const normalized = row
        ? normalizeSeoConfig(row.draft)
        : overviewData
          ? seedFromDefaults(overviewData.defaults)
          : createSeoConfig()
      form.value = normalized
      version.value = row?.version ?? 0
      publishedAt.value = row?.publishedAt ?? null
      updatedAt.value = row?.updatedAt ?? null
      snapshot.value = JSON.stringify(normalized)
    } catch (err) {
      errorMessage.value = apiError(err, '載入 SEO 設定失敗')
    } finally {
      loading.value = false
    }
  }

  async function saveDraft(showMessage = true): Promise<boolean> {
    busy.value = true
    clearNotices()
    try {
      const res = await $fetch<{ data: { version: number; updatedAt: string } }>('/api/admin/modules/seo', {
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

  async function publish(): Promise<void> {
    if (version.value === 0 || dirty.value) {
      const saved = await saveDraft(false)
      if (!saved) return
    }
    busy.value = true
    clearNotices()
    try {
      const res = await $fetch<{
        data: { unchanged: boolean; publishedAt: string; invalidatedTags: string[]; warnings: SeoFieldIssue[] }
      }>('/api/admin/modules/seo/publish', { method: 'POST' })
      if (res.data.unchanged) {
        successMessage.value = '草稿與已發佈內容一致，無需重複發佈'
      } else {
        successMessage.value = 'SEO / GEO 配置已發佈，前台 robots.txt 與 llms.txt 已同步'
        if (res.data.warnings?.length) fieldIssues.value = res.data.warnings
      }
      const row = await $fetch<{ data: ModuleRow | null }>('/api/admin/modules/seo')
      publishedAt.value = row.data?.publishedAt ?? null
      updatedAt.value = row.data?.updatedAt ?? null
      version.value = row.data?.version ?? version.value
      snapshot.value = JSON.stringify(form.value)
      void fetchOverview(true)
    } catch (err) {
      errorMessage.value = apiError(err, '發佈失敗')
      fieldIssues.value = extractIssues(err)
    } finally {
      busy.value = false
    }
  }

  async function retract(): Promise<void> {
    if (!window.confirm('撤回後前台將不再套用自訂 SEO / GEO 配置（robots.txt 與 llms.txt 回退預設），確定撤回？')) return
    busy.value = true
    clearNotices()
    try {
      await $fetch('/api/admin/modules/seo/retract', { method: 'POST' })
      successMessage.value = '已撤回 SEO / GEO 配置'
      const row = await $fetch<{ data: ModuleRow | null }>('/api/admin/modules/seo')
      publishedAt.value = row.data?.publishedAt ?? null
      updatedAt.value = row.data?.updatedAt ?? null
    } catch (err) {
      errorMessage.value = apiError(err, '撤回失敗')
    } finally {
      busy.value = false
    }
  }

  /** 丟棄未儲存修改，回到上次載入 / 儲存狀態 */
  function resetChanges() {
    form.value = normalizeSeoConfig(JSON.parse(snapshot.value))
    clearNotices()
    successMessage.value = '已放棄未儲存的修改'
  }

  /** 依當前已標記處理清單過濾出真正待修復的問題 */
  const activeIssues = computed<SeoAuditIssue[]>(() => {
    const dismissed = new Set(form.value.audit.dismissed)
    return (overview.value?.issues ?? []).filter(issue => !dismissed.has(issue.id))
  })

  const issueStats = computed(() => {
    const issues = activeIssues.value
    const critical = issues.filter(i => i.severity === 'critical').reduce((sum, i) => sum + i.count, 0)
    const warning = issues.filter(i => i.severity === 'warning').reduce((sum, i) => sum + i.count, 0)
    const geo = issues.filter(i => i.severity === 'geo').reduce((sum, i) => sum + i.count, 0)
    return { total: critical + warning + geo, critical, warning, geo, issueKinds: issues.length }
  })

  return {
    form,
    overview,
    version,
    publishedAt,
    updatedAt,
    loading,
    overviewLoading,
    busy,
    errorMessage,
    fieldIssues,
    successMessage,
    dirty,
    isPublished,
    activeIssues,
    issueStats,
    load,
    fetchOverview,
    saveDraft,
    publish,
    retract,
    resetChanges
  }
}
