/**
 * 首頁區塊的「即時預覽解析」：把編輯器目前的草稿文檔解析成前台可渲染資料。
 *
 * 用途：後台 Page Builder 畫布在每次編輯後呼叫，將結果透過 cms:render 推回 iframe，
 * 讓畫布即時反映未儲存的修改（免重載 iframe）。本流程不落庫、不寫快照、不走快取。
 *
 * 與正式儲存 / 發佈共用同一套規則：
 *   - normalizeSections 補齊欄位
 *   - validateContent('module:home') 做結構 + 引用校驗（issues 轉為 warnings 回傳，不阻斷預覽）
 *   - resolveSections({ preview: true }) 解析（引用來源讀草稿）
 *   - 額外比對手動團號，提示哪些團號會被前台略過（下架 / 未上架 / 無圖）
 */

import { normalizeSections } from '../../shared/cms/sections'
import { resolveSections } from '../repositories/sections'
import { validateContent } from './validation'

export interface PreviewWarning {
  level: 'error' | 'warning'
  /** 對應的區塊 id（可選；能定位到區塊時填） */
  sectionId?: string
  message: string
}

export interface HomePreviewResult {
  blocks: Awaited<ReturnType<typeof resolveSections>>
  warnings: PreviewWarning[]
}

function asTourCodes(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map(v => v.trim())
    : []
}

export async function resolveHomePreview(rawBlocks: unknown): Promise<HomePreviewResult> {
  const blocks = normalizeSections(rawBlocks)

  const [issues, resolved] = await Promise.all([
    validateContent('module:home', { blocks }),
    resolveSections(blocks, { preview: true })
  ])

  const warnings: PreviewWarning[] = issues
    .filter(issue => issue.level === 'error' || issue.level === 'warning')
    .map(issue => ({
      level: issue.level === 'error' ? 'error' : 'warning',
      message: issue.message
    }))

  // 手動團號：比對實際解析結果，指出會被前台靜默略過的團號
  const resolvedTours = new Map<string, Set<string>>()
  for (const section of resolved) {
    if (section.type !== 'tour-list') continue
    const tours = (section.data.tours as { tourCode?: unknown }[] | undefined) ?? []
    resolvedTours.set(section.id, new Set(tours.map(t => String(t.tourCode ?? ''))))
  }

  for (const block of blocks) {
    if (block.type !== 'tour-list') continue
    if (block.enabled === false) continue
    if (String(block.config?.mode ?? 'auto') !== 'manual') continue

    const codes = asTourCodes(block.config?.tourIds)
    if (!codes.length) continue
    const visible = resolvedTours.get(block.id) ?? new Set<string>()
    const missing = codes.filter(code => !visible.has(code))
    if (!missing.length) continue

    const name = block.name || block.title || '旅行團列表'
    warnings.push({
      level: 'warning',
      sectionId: block.id,
      message: `「${name}」有 ${missing.length} 個團號不可用（未上架、已下架或無圖），前台已略過：${missing.join('、')}`
    })
  }

  return { blocks: resolved, warnings }
}
