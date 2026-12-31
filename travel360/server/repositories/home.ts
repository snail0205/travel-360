/**
 * 首頁裝修倉儲（module:home）。
 *
 * 讀「已發佈」的 home 模組文檔（?preview=1 時讀 draft），把區塊清單交給共用解析層
 * （server/repositories/sections.ts）解析成前台可直接渲染的資料。
 *
 * 本檔只負責「首頁」這個容器：讀取模組文檔後交給 resolveSections 解析。
 */

import { readModuleDoc } from './module'
import { resolveSections } from './sections'
import type { ResolvedHome } from '../../shared/cms/sections'

export type {
  ResolvedBannerItem,
  ResolvedDestinationCard,
  ResolvedFaqGroup,
  ResolvedFaqItem,
  ResolvedGuideCard,
  ResolvedHome,
  ResolvedHomeBlock,
  ResolvedPromoItem,
  ResolvedReviewItem,
  ResolvedSection,
  ResolvedServiceItem,
  ResolvedShortTour,
  ResolvedWhyUsItem
} from '../../shared/cms/sections'

/**
 * 讀取前台首頁裝修。
 * 尚未初始化 / 尚未發佈時返回 null，由前台回退到預設版面。
 */
export async function readHome(useDraft = false): Promise<ResolvedHome | null> {
  const doc = await readModuleDoc('home', useDraft)
  if (!doc) return null
  // 預覽（useDraft）一併讓引用來源讀草稿（如 Banner 草稿），前台正式請求仍只讀已發佈
  return { blocks: await resolveSections(doc.blocks, { preview: useDraft }) }
}
