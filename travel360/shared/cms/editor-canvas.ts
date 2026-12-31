/**
 * 編輯器「真實頁面預覽畫布」的父子頁面通訊協議（後台 iframe ↔ 後台主頁面）。
 *
 * 資料流單向：文檔（父頁面）→ 服務端解析 → iframe 渲染；
 * iframe 只回傳「使用者意圖」（選中、拖曳排序），由父頁面修改文檔，不把 DOM 當狀態存儲。
 *
 * 訊息只承載純資料（字串 / 數字 / 物件），不傳任何 HTML；
 * 兩端都必須先驗證 origin 與 source，再用 parseCanvasMessage 收斂型別。
 *
 * 純型別 + 純函式，不含瀏覽器 / 服務端依賴，故 app 與 server 皆可匯入。
 */

import type { ResolvedSection } from './sections'

// ---------------------------------------------------------------------------
// 選中模型
// ---------------------------------------------------------------------------

export type EditorSelection =
  | { kind: 'page' }
  | { kind: 'section'; sectionId: string }
  | { kind: 'tour-item'; sectionId: string; itemId: string }
  | { kind: 'banner'; bannerId: string; sectionId?: string }

// ---------------------------------------------------------------------------
// 訊息定義
// ---------------------------------------------------------------------------

export const CANVAS_MESSAGE = {
  /** 畫布 → 父：預覽已就緒，可以接收 cms:render */
  ready: 'cms:ready',
  /** 畫布 → 父：使用者點選了某個元素（或空白處取消選中） */
  select: 'cms:select',
  /** 畫布 → 父：可見區塊被拖曳排序（只含畫布上可見的區塊 id，新順序） */
  reorderSections: 'cms:reorder-sections',
  /** 畫布 → 父：某個產品列表的卡片被拖曳排序（新順序的團號） */
  reorderTourItems: 'cms:reorder-tour-items',
  /** 畫布 → 父：使用者要求刪除某個區塊（畫布不自行改文檔，交由父頁面處理） */
  deleteSection: 'cms:delete-section',
  /** 父 → 畫布：同步選中狀態（畫布高亮對應元素） */
  selection: 'cms:selection',
  /** 父 → 畫布：捲動到指定區塊（左欄大綱點選） */
  scrollTo: 'cms:scroll-to',
  /** 父 → 畫布：以最新解析結果重繪畫布（免重載 iframe） */
  render: 'cms:render'
} as const

/** 畫布（iframe）→ 父頁面 */
export type CanvasChildMessage =
  | { type: typeof CANVAS_MESSAGE.ready }
  | { type: typeof CANVAS_MESSAGE.select; selection: EditorSelection }
  | { type: typeof CANVAS_MESSAGE.reorderSections; ids: string[] }
  | { type: typeof CANVAS_MESSAGE.reorderTourItems; sectionId: string; codes: string[] }
  | { type: typeof CANVAS_MESSAGE.deleteSection; sectionId: string }

/** 父頁面 → 畫布（iframe） */
export type CanvasParentMessage =
  | { type: typeof CANVAS_MESSAGE.selection; selection: EditorSelection }
  | { type: typeof CANVAS_MESSAGE.scrollTo; sectionId: string }
  | { type: typeof CANVAS_MESSAGE.render; blocks: ResolvedSection[] }

export type CanvasMessage = CanvasChildMessage | CanvasParentMessage

// ---------------------------------------------------------------------------
// 解析 / 校驗
// ---------------------------------------------------------------------------

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

/** 把未知輸入收斂成合法的 Selection；不合法返回 null */
export function parseSelection(raw: unknown): EditorSelection | null {
  const row = asRecord(raw)
  if (!row) return null
  const kind = row.kind
  if (kind === 'page') return { kind: 'page' }
  if (kind === 'section') {
    return typeof row.sectionId === 'string' && row.sectionId
      ? { kind: 'section', sectionId: row.sectionId }
      : null
  }
  if (kind === 'tour-item') {
    return typeof row.sectionId === 'string' && row.sectionId && typeof row.itemId === 'string' && row.itemId
      ? { kind: 'tour-item', sectionId: row.sectionId, itemId: row.itemId }
      : null
  }
  if (kind === 'banner') {
    if (typeof row.bannerId !== 'string' || !row.bannerId) return null
    return typeof row.sectionId === 'string' && row.sectionId
      ? { kind: 'banner', bannerId: row.bannerId, sectionId: row.sectionId }
      : { kind: 'banner', bannerId: row.bannerId }
  }
  return null
}

/** 區塊清單消毒：只保留具備字串 id / type 的物件，其餘丟棄 */
function parseResolvedBlocks(raw: unknown): ResolvedSection[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map(item => asRecord(item))
    .filter((item): item is Record<string, unknown> => {
      return !!item && typeof item.id === 'string' && item.id !== '' && typeof item.type === 'string' && item.type !== ''
    })
    .map(item => item as unknown as ResolvedSection)
}

/** 把 postMessage 的 payload 收斂成協議內訊息；非協議訊息或欄位不合法者返回 null */
export function parseCanvasMessage(raw: unknown): CanvasMessage | null {
  const data = asRecord(raw)
  if (!data || typeof data.type !== 'string') return null

  switch (data.type) {
    case CANVAS_MESSAGE.ready:
      return { type: CANVAS_MESSAGE.ready }

    case CANVAS_MESSAGE.select: {
      const selection = parseSelection(data.selection)
      return selection ? { type: CANVAS_MESSAGE.select, selection } : null
    }

    case CANVAS_MESSAGE.reorderSections:
      return isStringArray(data.ids) ? { type: CANVAS_MESSAGE.reorderSections, ids: data.ids } : null

    case CANVAS_MESSAGE.reorderTourItems:
      return typeof data.sectionId === 'string' && data.sectionId && isStringArray(data.codes)
        ? { type: CANVAS_MESSAGE.reorderTourItems, sectionId: data.sectionId, codes: data.codes }
        : null

    case CANVAS_MESSAGE.deleteSection:
      return typeof data.sectionId === 'string' && data.sectionId
        ? { type: CANVAS_MESSAGE.deleteSection, sectionId: data.sectionId }
        : null

    case CANVAS_MESSAGE.selection: {
      const selection = parseSelection(data.selection)
      return selection ? { type: CANVAS_MESSAGE.selection, selection } : null
    }

    case CANVAS_MESSAGE.scrollTo:
      return typeof data.sectionId === 'string' && data.sectionId
        ? { type: CANVAS_MESSAGE.scrollTo, sectionId: data.sectionId }
        : null

    case CANVAS_MESSAGE.render:
      return { type: CANVAS_MESSAGE.render, blocks: parseResolvedBlocks(data.blocks) }

    default:
      return null
  }
}
