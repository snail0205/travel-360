/**
 * 頁面（pages）文檔型別：後台編輯器、前台倉儲、種子腳本共用的單一權威定義。
 *
 * 兩種模板：
 *   about  —— 品牌扉頁（首屏 / 關鍵數字 / 公司介紹 / 里程碑 / 回顧展望 / 分行聯絡）
 *   legal  —— 法務條款（隱私政策 / 用戶協議）：標題 + 章節[]（標題 + 受控富文本正文）
 *
 * 前台在 CMS 尚未初始化時回退到內建文案（見 app/data/pages.ts），
 * 故型別必須保持「完整」——每個欄位都有明確型別，避免模板讀空值報錯。
 */

export type PageTemplate = 'about' | 'legal'

/** 固定的頁面 code → 對外路徑（新增頁面時可自訂，但這三個是既有站點路徑） */
export const PAGE_CODES = ['about-us', 'privacy', 'terms'] as const
export type PageCode = (typeof PAGE_CODES)[number]

export const PAGE_TEMPLATES: { value: PageTemplate; label: string; hint: string }[] = [
  { value: 'about', label: '品牌扉頁（about）', hint: '關於我們類的圖文頁，含首屏、關鍵數字、里程碑等結構' },
  { value: 'legal', label: '法務條款（legal）', hint: '隱私政策 / 用戶協議等條款頁，正文使用受控富文本' }
]

export interface PageSeo {
  title: string
  description: string
}

export interface PageAction {
  label: string
  to: string
}

export interface AboutFact {
  value: string
  label: string
}

export interface AboutMilestone {
  tag: string
  title: string
  desc: string
}

export interface AboutPageDoc {
  code: string
  slug: string
  template: 'about'
  title: string
  seo: PageSeo
  hero: {
    title: string
    lead: string
    image: string
    imageAlt: string
    caption: string
    facts: AboutFact[]
    primary: PageAction
    secondary: PageAction
  }
  intro: {
    heading: string
    paragraphs: string[]
    points: string[]
    image: string
    imageAlt: string
    caption: string
  }
  milestones: {
    heading: string
    lead: string
    items: AboutMilestone[]
  }
  journey: {
    title: string
    titleEn: string
    paragraphs: string[]
    contactNote: string
    email: string
  }
  cta: {
    heading: string
    text: string
    primary: PageAction
    hotlineLabel: string
    hotlineTel: string
    whatsappLabel: string
    whatsappNumber: string
    whatsappGreeting: string
  }
}

export interface LegalSection {
  heading: string
  html: string
}

export interface LegalPageDoc {
  code: string
  slug: string
  template: 'legal'
  title: string
  subtitle: string
  /** 最後更新日期（YYYY-MM-DD），由運營顯式填寫，不自動取當前日期 */
  updateDate: string
  heroImage: string
  heroImageAlt: string
  seo: PageSeo
  sections: LegalSection[]
}

export type PageDoc = AboutPageDoc | LegalPageDoc

/** 新建 about 頁面的空白骨架（後台「新增頁面」用） */
export function createAboutDoc(code: string, slug: string): AboutPageDoc {
  return {
    code,
    slug,
    template: 'about',
    title: '',
    seo: { title: '', description: '' },
    hero: {
      title: '',
      lead: '',
      image: '',
      imageAlt: '',
      caption: '',
      facts: [],
      primary: { label: '探索旅行團', to: '/category' },
      secondary: { label: '查看分行地址', to: '/branches' }
    },
    intro: { heading: '公司介紹', paragraphs: [], points: [], image: '', imageAlt: '', caption: '' },
    milestones: { heading: '發展里程碑', lead: '', items: [] },
    journey: { title: '回顧及展望', titleEn: 'OUR JOURNEY FORWARD', paragraphs: [], contactNote: '', email: '' },
    cta: {
      heading: '全港分行網絡',
      text: '',
      primary: { label: '查看分行地址', to: '/branches' },
      hotlineLabel: '',
      hotlineTel: '',
      whatsappLabel: 'WhatsApp 報名查詢',
      whatsappNumber: '',
      whatsappGreeting: '你好，我要諮詢'
    }
  }
}

/** 新建 legal 頁面的空白骨架（後台「新增頁面」用） */
export function createLegalDoc(code: string, slug: string): LegalPageDoc {
  return {
    code,
    slug,
    template: 'legal',
    title: '',
    subtitle: '',
    updateDate: '',
    heroImage: '/images/carousel-5.webp',
    heroImageAlt: '',
    seo: { title: '', description: '' },
    sections: [{ heading: '', html: '' }]
  }
}

/** 依模板建立空白文檔 */
export function createPageDoc(template: PageTemplate, code: string, slug: string): PageDoc {
  return template === 'about' ? createAboutDoc(code, slug) : createLegalDoc(code, slug)
}

/** 'YYYY-MM-DD' → 'YYYY 年 M 月 D 日'（法務頁「最後更新」顯示用）；無法解析時原樣返回 */
export function formatLegalDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!m) return value
  return `${m[1]} 年 ${Number(m[2])} 月 ${Number(m[3])} 日`
}
