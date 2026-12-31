/**
 * 同步適配器接口（方案 §8.1）。
 *
 * 新增來源只實現 SyncAdapter 與 sync_sources.config，暫存 / 校驗 / 投影 / 新鮮度 / 告警
 * 全部複用；適配器只負責「拉取 + 規範化成原始行」，不碰 CMS 投影表。
 *
 * 規範化後統一為 Record<string, string> 行（列名即契約列名），交由 validate.ts 校驗。
 */

import type { SyncSourceType } from './settings'

export interface SyncInput {
  /** sync_sources.config（如 views 名稱） */
  config: Record<string, unknown>
  /** CSV 適配器：後台上傳提供的 UTF-8 文字內容 */
  files?: { products?: string; departures?: string; portal?: string }
  sourceId?: string
}

export interface SyncRawRow {
  [column: string]: string
}

export interface RawFetchResult {
  products: SyncRawRow[]
  departures: SyncRawRow[]
  portal: SyncRawRow[]
  /** 來源資料時間（用於追溯；非必填） */
  sourceTime: string
  columns: { products: string[]; departures: string[]; portal: string[] | null }
  /**
   * 投影成功後的收尾提交（可選）。
   *
   * 適配器若有「拉取階段產生、但必須等投影成功才可落盤」的狀態（如 API 增量游標 / 全量快照），
   * 透過此回調延後提交：投影失敗（failed / rejected）時不會被呼叫，
   * 下一次同步會沿用舊狀態重拉同一增量窗口（投影為幂等 upsert），避免狀態超前導致漏資料。
   */
  commit?: () => Promise<void>
}

export interface SyncAdapter {
  name: string
  type: SyncSourceType
  fetch(input: SyncInput): Promise<RawFetchResult>
}

/** 適配器註冊表：type → adapter（csv 走兩段式，見 index.ts） */
const registry = new Map<SyncSourceType, SyncAdapter>()

export function registerAdapter(adapter: SyncAdapter): void {
  registry.set(adapter.type, adapter)
}

export function getAdapter(type: SyncSourceType): SyncAdapter | null {
  return registry.get(type) ?? null
}
