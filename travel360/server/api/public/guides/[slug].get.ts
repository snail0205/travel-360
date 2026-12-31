/**
 * GET /api/public/guides/:slug
 *
 * 前台只讀接口：單篇攻略詳情（文檔 + 已解析的關聯行程）。
 * 找不到（未發佈 / 已撤回 / 不存在）時 data 為 null，由前台回退內建資料或顯示「攻略不存在」。
 *
 * 快取：cache key 帶 cache_tags 版本號（guide-list；任一攻略發佈/撤回都會遞增），
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { getRouterParam } from 'h3'
import { readGuideBySlug } from '../../../repositories/guide'
import { getCacheTagVersions } from '../../../services/cache-tags'
import { fail, ok } from '../../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../../utils/preview'

const CACHE_TAGS = ['guide-list']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const slug = getRouterParam(event, 'slug') || ''
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readGuideBySlug(slug, preview))
    } catch (err) {
      return fail(event, err)
    }
  },
  {
    maxAge: 300,
    staleMaxAge: 600,
    shouldBypassCache: event => isPreviewRequest(event),
    getKey: async (event) => {
      const slug = getRouterParam(event, 'slug') || ''
      const v = await getCacheTagVersions(CACHE_TAGS)
      return `public_guide_${slug}_${v['guide-list']}`
    }
  }
)
