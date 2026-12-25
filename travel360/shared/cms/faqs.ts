/**
 * FAQ（faq_groups）文檔型別：後台編輯器、前台倉儲、種子腳本共用的單一權威定義。
 *
 * 以「分組」為發布單元：題目清單嵌在 draft.items 內。
 *   scope 決定這組問答顯示在哪個前台位置：
 *     all    —— /faq 常見問題主頁（同時作為首頁未裝修時的回退）
 *     rail   —— /high-speed-rail 高鐵系列頁
 *     tour   —— 旅行團詳情頁
 *     custom —— 自訂位置（前台不自動載入，預留给活動頁）
 *
 * 前台在 CMS 尚未初始化 / 未發佈時回退到 app/data/faqs.ts 的內建問答。
 */

export type FaqScope = 'all' | 'rail' | 'tour' | 'custom'

export const FAQ_SCOPES: { value: FaqScope; label: string; hint: string; previewPath: string }[] = [
  { value: 'all', label: '全站通用（/faq）', hint: '顯示於 /faq 常見問題主頁；首頁未設定 FAQ 區塊時也會取用', previewPath: '/faq' },
  { value: 'rail', label: '高鐵系列頁', hint: '顯示於 /high-speed-rail 的常見問題區塊', previewPath: '/high-speed-rail' },
  { value: 'tour', label: '產品詳情頁', hint: '顯示於旅行團詳情頁的常見問題區塊', previewPath: '/category' },
  { value: 'custom', label: '自訂位置', hint: '預留給指定頁面或活動使用，前台不會自動載入', previewPath: '/faq' }
]

export function isFaqScope(value: string): value is FaqScope {
  return (FAQ_SCOPES as { value: string }[]).some(s => s.value === value)
}

export function faqScopeLabel(value: string): string {
  return FAQ_SCOPES.find(s => s.value === value)?.label || value || '—'
}

export interface FaqItemDoc {
  /** 問題 */
  q: string
  /** 答案（逐段存放，前台按行渲染為段落 / 圓點清單） */
  a: string[]
  /** 組內排序（後台按陣列順序自動重排 0..n） */
  sort: number
  /** 單題停用（不影響整組） */
  enabled: boolean
}

export interface FaqGroupDoc {
  code: string
  /** 分組標題；高鐵等平鋪頁可留空 */
  category: string
  scope: FaqScope
  sort: number
  /** 整組停用：停用後所有引用位置都不顯示 */
  enabled: boolean
  items: FaqItemDoc[]
}

/** 新建 FAQ 分組的空白骨架（後台「新增分組」用） */
export function createFaqGroupDoc(code: string, scope: FaqScope = 'all'): FaqGroupDoc {
  return {
    code,
    category: '',
    scope,
    sort: 0,
    enabled: true,
    items: [{ q: '', a: [''], sort: 0, enabled: true }]
  }
}
