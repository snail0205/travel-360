/**
 * SEO / GEO 產物（sitemap、llms、release、SKILL、agents、api-catalog）的快取 key。
 *
 * 這些端點聚合全站「已發佈」內容（產品 / 目的地 / 攻略 / FAQ / 頁面 / 全局設定），
 * 任一內容發佈、撤回或同步都會遞增對應 cache_tags 版本號；把這些版本號拼進 key，
 * 即可讓快取自然失效——發佈後下一次請求就拿到新產物，無需手工清快取或重新建置。
 *
 * 連庫失敗（未初始化 / DB 不可用）時回退固定 key：此時 agent-content 會輸出內建資料，
 * 端點仍可正常回應，只是不再按版本號失效（清快取或重建即可）。
 */

import { getCacheTagVersions } from '../services/cache-tags'

/** 覆蓋全站內容變更的聚合標籤；任一變更都會反映到 SEO 產物 */
const SEO_CACHE_TAGS = [
  'global',
  'nav',
  'footer',
  'home',
  'seo',
  'menu',
  'banner',
  'tours',
  'tour-list',
  'destination-list',
  'guide-list',
  'faq',
  'branch',
  'sitemap'
]

export async function seoCacheKey(prefix: string): Promise<string> {
  try {
    const versions = await getCacheTagVersions(SEO_CACHE_TAGS)
    const suffix = SEO_CACHE_TAGS.map(tag => versions[tag] ?? 0).join('_')
    return `${prefix}_${suffix}`
  } catch {
    return `${prefix}_fallback`
  }
}
