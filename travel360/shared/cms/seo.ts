/**
 * SEO / GEO 工作台配置（cms_modules.key='seo'）。
 *
 * 型別、預設值與 robots.txt 生成規則由前後端共用：
 * - 後台 SEO / GEO 工作台（/admin/system/seo）以整份草稿 / 發佈維護；
 * - 服務端發佈校驗（validation.ts）與 /robots.txt、/llms.txt 讀取已發佈快照。
 *
 * 說明：預設值只包含結構性預設（語言、分隔符、模板骨架與爬蟲清單），
 * 不寫入任何內容或統計數字；實際站點資料由 /api/admin/seo/overview 從資料庫計算。
 */

export type SeoLocale = 'zh_HK' | 'zh_CN' | 'en_HK'
export type SeoContentTypeKey = 'guides' | 'faqs' | 'products' | 'taxonomies'
export type SeoSchemaType = 'Article' | 'FAQPage' | 'TouristTrip' | 'CollectionPage'
export type SeoBotPolicy = 'all' | 'guides' | 'disallow'

export interface SeoContentRule {
  /** 是否允許搜尋引擎索引此內容類型 */
  index: boolean
  schema: SeoSchemaType
  titleTemplate: string
  descriptionTemplate: string
  citationSnippet: string
}

export interface SeoBotRule {
  /** robots.txt 的 User-agent 標識（同時作為彈窗 / 測試器選項的 key） */
  id: string
  name: string
  purpose: string
  policy: SeoBotPolicy
}

export interface SeoConfig {
  basics: {
    siteName: string
    locale: SeoLocale
    separator: string
    titleTemplate: string
    homeTitle: string
    homeDescription: string
    breadcrumbs: boolean
    noindexArchives: boolean
  }
  contentTypes: Record<SeoContentTypeKey, SeoContentRule>
  schema: {
    orgName: string
    orgLicense: string
    orgPhone: string
    orgAddress: string
    ogImage: string
    ogTitle: string
    ogDescription: string
  }
  llms: {
    enabled: boolean
    fullEnabled: boolean
    content: string
  }
  crawling: {
    bots: SeoBotRule[]
    canonicalSelf: boolean
    blockParams: boolean
    verifications: {
      gsc: string
      bing: string
      ga4: string
      gtm: string
    }
    robots: string
  }
  audit: {
    /** 已標記處理的問題 id（下次掃描不再列入待修復） */
    dismissed: string[]
  }
}

export const SEO_LOCALES: { value: SeoLocale; label: string }[] = [
  { value: 'zh_HK', label: 'zh-HK（香港繁體中文）' },
  { value: 'zh_CN', label: 'zh-CN（簡體中文）' },
  { value: 'en_HK', label: 'en-HK（香港英文）' }
]

export const SEO_SEPARATORS = ['|', '-', '·', '—'] as const

export const SEO_SCHEMA_OPTIONS: { value: SeoSchemaType; label: string }[] = [
  { value: 'Article', label: 'Schema: Article' },
  { value: 'FAQPage', label: 'Schema: FAQPage' },
  { value: 'TouristTrip', label: 'Schema: TouristTrip' },
  { value: 'CollectionPage', label: 'Schema: CollectionPage' }
]

/** 模板變數的顯示名：頁面上以膠囊呈現，不顯示 %%key%% 原始符號 */
export const SEO_TOKEN_LABELS: Record<string, string> = {
  title: '頁面標題',
  sep: '分隔符',
  sitename: '網站品牌名稱',
  destination: '目的地',
  duration: '天數',
  transit_time: '車程時間',
  price_hkd: '參考價格',
  excerpt: '摘要',
  term_title: '分類名稱',
  short_answer: '簡答',
  currentyear: '年份',
  slug: '文章代稱'
}

/** 依變數 key 產生 { key, label } 清單，供模板欄位與提示使用 */
export function seoTokens(keys: string[]): { key: string; label: string }[] {
  return keys.map(key => ({ key, label: SEO_TOKEN_LABELS[key] ?? key }))
}


export interface SeoContentTypeMeta {
  key: SeoContentTypeKey
  label: string
  panelTitle: string
  urlPrefix: string
  sample: {
    title: string
    destination: string
    duration: string
    transitTime: string
    priceHkd: string
    excerpt: string
    termTitle: string
    shortAnswer: string
  }
}

/** 內容類型標籤與預覽示例（示例僅用於即時預覽模板渲染，不寫入資料庫） */
export const SEO_CONTENT_TYPES: SeoContentTypeMeta[] = [
  {
    key: 'guides',
    label: '旅遊攻略',
    panelTitle: '旅遊攻略實體與模板',
    urlPrefix: '/guide/%%slug%%',
    sample: {
      title: '廣州三日兩夜高鐵自由行完全指南',
      destination: '廣州',
      duration: '3 日 2 夜',
      transitTime: '48 分鐘',
      priceHkd: 'HK$1,480',
      excerpt: '從香港西九龍乘高鐵 48 分鐘直達廣州南站，精選沙面島與地道早茶路線。',
      termTitle: '廣州',
      shortAnswer: '香港居民持回鄉證可乘高鐵直達，無需另辦簽證。'
    }
  },
  {
    key: 'faqs',
    label: '常見問題 (FAQ)',
    panelTitle: '常見問題 (FAQ) 實體與模板',
    urlPrefix: '/faq/%%slug%%',
    sample: {
      title: '香港旅客回鄉證過期如何處理',
      destination: '廣州',
      duration: '2 日',
      transitTime: '1 小時',
      priceHkd: 'HK$880',
      excerpt: '解答香港旅客出發前的證件與報名疑問。',
      termTitle: '常見問題',
      shortAnswer: '可於中旅社辦理臨時通行證或換發新證，建議出發前 7 個工作天辦理。'
    }
  },
  {
    key: 'products',
    label: '旅遊產品',
    panelTitle: '旅遊產品實體與模板',
    urlPrefix: '/tour/%%slug%%',
    sample: {
      title: '廣州長隆野生動物世界 3 天純玩團',
      destination: '廣州',
      duration: '3 天',
      transitTime: '48 分鐘',
      priceHkd: 'HK$1,480',
      excerpt: '香港西九龍高鐵往返，入住長隆酒店，純玩無購物。',
      termTitle: '廣州',
      shortAnswer: '團費已含高鐵票、住宿、門票及指定餐食。'
    }
  },
  {
    key: 'taxonomies',
    label: '分類與標籤',
    panelTitle: '目的地分類與標籤模板',
    urlPrefix: '/destination/%%slug%%',
    sample: {
      title: '廣州旅遊攻略與高鐵團合集',
      destination: '廣州',
      duration: '多日',
      transitTime: '48 分鐘',
      priceHkd: 'HK$499',
      excerpt: '匯總廣州熱門景點、美食與最新高鐵團期。',
      termTitle: '廣州',
      shortAnswer: '廣州為大灣區核心城市，高鐵 48 分鐘直達，適合週末短線遊。'
    }
  }
]

export const SEO_DEFAULT_BOTS: SeoBotRule[] = [
  { id: 'Google-Extended', name: 'Google-Extended', purpose: 'Google AI Overview 與 Gemini 引用', policy: 'all' },
  { id: 'GPTBot', name: 'GPTBot / OAI-SearchBot', purpose: 'ChatGPT Search 旅遊問答引用', policy: 'all' },
  { id: 'PerplexityBot', name: 'PerplexityBot', purpose: 'Perplexity AI 來源卡片引用', policy: 'all' },
  { id: 'ClaudeBot', name: 'ClaudeBot', purpose: 'Anthropic Claude 檢索引用', policy: 'all' },
  { id: 'Bytespider', name: 'Bytespider', purpose: '高頻訓練爬蟲（頻寬保護）', policy: 'all' }
]

const DEFAULT_CONTENT_RULES: Record<SeoContentTypeKey, SeoContentRule> = {
  guides: {
    index: true,
    schema: 'Article',
    titleTemplate: '%%title%% - %%destination%%旅遊攻略 (%%currentyear%%) | %%sitename%%',
    descriptionTemplate: '%%excerpt%% 查看旅遊360 最新整理的%%destination%%交通與香港出發貼士。',
    citationSnippet: '【核心結論】%%destination%%適合%%duration%%遊覽，香港西九龍出發約%%transit_time%%，參考預算 %%price_hkd%%。'
  },
  faqs: {
    index: true,
    schema: 'FAQPage',
    titleTemplate: '%%title%% - 香港旅遊 FAQ | %%sitename%%',
    descriptionTemplate: '解答香港旅客關於%%title%%的證件、行李與改簽疑問。',
    citationSnippet: '【直接回答】%%short_answer%%（適用：香港居民／回鄉證旅客）'
  },
  products: {
    index: true,
    schema: 'TouristTrip',
    titleTemplate: '%%title%% (香港出發) - %%destination%%旅行團 | %%sitename%%',
    descriptionTemplate: '%%excerpt%% 透明團費 HKD 報價，立即查看出發日期。',
    citationSnippet: '【行程參數】出發地：香港西九龍 | 天數：%%duration%% | 團費：%%price_hkd%% 起。'
  },
  taxonomies: {
    index: true,
    schema: 'CollectionPage',
    titleTemplate: '%%term_title%%旅遊團及攻略 | %%sitename%%',
    descriptionTemplate: '匯總旅遊360 %%term_title%%最新高鐵團與自由行攻略。',
    citationSnippet: '【目的地概覽】旅遊360 提供 %%term_title%% 精選線路與香港分行諮詢服務。'
  }
}

export function createSeoConfig(): SeoConfig {
  return {
    basics: {
      siteName: '',
      locale: 'zh_HK',
      separator: '|',
      titleTemplate: '%%title%% %%sep%% %%sitename%%',
      homeTitle: '',
      homeDescription: '',
      breadcrumbs: true,
      noindexArchives: true
    },
    contentTypes: {
      guides: { ...DEFAULT_CONTENT_RULES.guides },
      faqs: { ...DEFAULT_CONTENT_RULES.faqs },
      products: { ...DEFAULT_CONTENT_RULES.products },
      taxonomies: { ...DEFAULT_CONTENT_RULES.taxonomies }
    },
    schema: {
      orgName: '',
      orgLicense: '',
      orgPhone: '',
      orgAddress: '',
      ogImage: '',
      ogTitle: '',
      ogDescription: ''
    },
    llms: {
      enabled: true,
      fullEnabled: true,
      content: ''
    },
    crawling: {
      bots: SEO_DEFAULT_BOTS.map(bot => ({ ...bot })),
      canonicalSelf: true,
      blockParams: true,
      verifications: { gsc: '', bing: '', ga4: '', gtm: '' },
      robots: ''
    },
    audit: {
      dismissed: []
    }
  }
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function isSchemaType(value: unknown): value is SeoSchemaType {
  return SEO_SCHEMA_OPTIONS.some(option => option.value === value)
}

function isLocale(value: unknown): value is SeoLocale {
  return SEO_LOCALES.some(option => option.value === value)
}

function isBotPolicy(value: unknown): value is SeoBotPolicy {
  return value === 'all' || value === 'guides' || value === 'disallow'
}

/** 以預設結構補齊（舊草稿缺欄位時不報錯），未知值一律回退預設 */
export function normalizeSeoConfig(raw: unknown): SeoConfig {
  const base = createSeoConfig()
  const doc = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>

  const basicsRaw = (doc.basics ?? {}) as Record<string, unknown>
  const schemaRaw = (doc.schema ?? {}) as Record<string, unknown>
  const llmsRaw = (doc.llms ?? {}) as Record<string, unknown>
  const crawlingRaw = (doc.crawling ?? {}) as Record<string, unknown>
  const verRaw = (crawlingRaw.verifications ?? {}) as Record<string, unknown>
  const auditRaw = (doc.audit ?? {}) as Record<string, unknown>

  const contentRaw = (doc.contentTypes ?? {}) as Record<string, unknown>
  const contentTypes = {} as Record<SeoContentTypeKey, SeoContentRule>
  for (const meta of SEO_CONTENT_TYPES) {
    const fallback = base.contentTypes[meta.key]
    const rule = (contentRaw[meta.key] ?? {}) as Record<string, unknown>
    contentTypes[meta.key] = {
      index: bool(rule.index, fallback.index),
      schema: isSchemaType(rule.schema) ? rule.schema : fallback.schema,
      titleTemplate: str(rule.titleTemplate, fallback.titleTemplate),
      descriptionTemplate: str(rule.descriptionTemplate, fallback.descriptionTemplate),
      citationSnippet: str(rule.citationSnippet, fallback.citationSnippet)
    }
  }

  // 爬蟲清單以預設 5 項為骨架，保留後台已存的 policy
  const savedBots = Array.isArray(crawlingRaw.bots) ? (crawlingRaw.bots as unknown[]) : []
  const savedById = new Map<string, Record<string, unknown>>()
  for (const item of savedBots) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const row = item as Record<string, unknown>
    if (typeof row.id === 'string') savedById.set(row.id, row)
  }
  const bots: SeoBotRule[] = base.crawling.bots.map(bot => {
    const saved = savedById.get(bot.id)
    const policy = saved && isBotPolicy(saved.policy) ? saved.policy : bot.policy
    return {
      id: bot.id,
      name: str(saved?.name, bot.name) || bot.name,
      purpose: str(saved?.purpose, bot.purpose) || bot.purpose,
      policy
    }
  })

  const dismissed = Array.isArray(auditRaw.dismissed)
    ? auditRaw.dismissed.filter((item): item is string => typeof item === 'string')
    : []

  return {
    basics: {
      siteName: str(basicsRaw.siteName, base.basics.siteName),
      locale: isLocale(basicsRaw.locale) ? basicsRaw.locale : base.basics.locale,
      separator: str(basicsRaw.separator, base.basics.separator) || base.basics.separator,
      titleTemplate: str(basicsRaw.titleTemplate, base.basics.titleTemplate),
      homeTitle: str(basicsRaw.homeTitle, base.basics.homeTitle),
      homeDescription: str(basicsRaw.homeDescription, base.basics.homeDescription),
      breadcrumbs: bool(basicsRaw.breadcrumbs, base.basics.breadcrumbs),
      noindexArchives: bool(basicsRaw.noindexArchives, base.basics.noindexArchives)
    },
    contentTypes,
    schema: {
      orgName: str(schemaRaw.orgName, base.schema.orgName),
      orgLicense: str(schemaRaw.orgLicense, base.schema.orgLicense),
      orgPhone: str(schemaRaw.orgPhone, base.schema.orgPhone),
      orgAddress: str(schemaRaw.orgAddress, base.schema.orgAddress),
      ogImage: str(schemaRaw.ogImage, base.schema.ogImage),
      ogTitle: str(schemaRaw.ogTitle, base.schema.ogTitle),
      ogDescription: str(schemaRaw.ogDescription, base.schema.ogDescription)
    },
    llms: {
      enabled: bool(llmsRaw.enabled, base.llms.enabled),
      fullEnabled: bool(llmsRaw.fullEnabled, base.llms.fullEnabled),
      content: str(llmsRaw.content, base.llms.content)
    },
    crawling: {
      bots,
      canonicalSelf: bool(crawlingRaw.canonicalSelf, base.crawling.canonicalSelf),
      blockParams: bool(crawlingRaw.blockParams, base.crawling.blockParams),
      verifications: {
        gsc: str(verRaw.gsc, ''),
        bing: str(verRaw.bing, ''),
        ga4: str(verRaw.ga4, ''),
        gtm: str(verRaw.gtm, '')
      },
      robots: str(crawlingRaw.robots, base.crawling.robots)
    },
    audit: { dismissed }
  }
}

/** 依爬蟲策略生成 robots.txt 內容（後台即時預覽、恢復預設與 /robots.txt 共用邏輯） */
export function buildRobotsText(bots: SeoBotRule[], siteUrl: string): string {
  const origin = (siteUrl || '').replace(/\/+$/, '')
  const lines: string[] = [
    'User-agent: *',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /*?s=',
    'Disallow: /*?sort=',
    ''
  ]

  for (const bot of bots) {
    lines.push(`User-agent: ${bot.id}`)
    if (bot.policy === 'all') {
      lines.push('Allow: /')
    } else if (bot.policy === 'guides') {
      lines.push('Allow: /guide/')
      lines.push('Allow: /faq/')
      lines.push('Disallow: /')
    } else {
      lines.push('Disallow: /')
    }
    lines.push('')
  }

  lines.push(`Sitemap: ${origin}/sitemap.xml`)
  lines.push('')
  return lines.join('\n')
}

/** 以當前爬蟲策略重新生成 robots 文本（保留原文本的 Sitemap 網域） */
export function regenerateRobots(config: SeoConfig, siteUrl: string): string {
  const current = config.crawling.robots
  const matched = current.match(/^Sitemap:\s*(.+?)\/sitemap\.xml\s*$/m)
  const origin = matched?.[1]?.trim() || siteUrl
  return buildRobotsText(config.crawling.bots, origin)
}

/** 統計 robots.txt 中的規則行數（Allow / Disallow） */
export function countRobotsRules(text: string): number {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => /^(Allow|Disallow):/i.test(line)).length
}

/** 模板預覽替換：僅供後台即時預覽使用 */
export function renderSeoTemplate(
  template: string,
  vars: Record<string, string>
): string {
  let out = template || ''
  for (const [key, value] of Object.entries(vars)) {
    out = out.split(`%%${key}%%`).join(value)
  }
  return out
}
