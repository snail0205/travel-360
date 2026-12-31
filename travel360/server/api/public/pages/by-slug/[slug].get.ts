/**
 * GET /api/public/pages/by-slug/:slug
 *
 * 前台只讀接口：依對外路徑（slug）讀取單個已發佈頁面，供通用動態路由 [...] 使用。
 * 尚未初始化 / 未發佈 / 不存在時 data 為 null，由前台按 404 處理。
 *
 * 快取：cache key 帶 page-list 的 cache_tags 版本號（任一頁面發佈 / 撤回都會遞增），
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { getRouterParam } from 'h3'
import { readPageBySlug } from '../../../../repositories/page'
import { getCacheTagVersions } from '../../../../services/cache-tags'
import { fail, ok } from '../../../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../../../utils/preview'

const CACHE_TAGS = ['page-list']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const slug = getRouterParam(event, 'slug') || ''
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readPageBySlug(slug, preview))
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
      return `public_page_slug_${slug}_${v['page-list']}`
    }
  }
)
