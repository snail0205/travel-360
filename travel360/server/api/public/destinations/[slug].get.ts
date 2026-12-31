/**
 * GET /api/public/destinations/:slug
 *
 * 前台只讀接口：單個目的地詳情（文檔 + 已解析的精選行程 / 相關攻略 / 同系列目的地）。
 * 找不到（未發佈 / 已撤回 / 不存在）時 data 為 null，由前台回退內建資料或顯示「目的地不存在」。
 *
 * 快取：cache key 帶 cache_tags 版本號（destination-list；任一目的地發佈/撤回都會遞增），
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { getRouterParam } from 'h3'
import { readDestinationBySlug } from '../../../repositories/destination'
import { getCacheTagVersions } from '../../../services/cache-tags'
import { fail, ok } from '../../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../../utils/preview'

const CACHE_TAGS = ['destination-list']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const slug = getRouterParam(event, 'slug') || ''
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readDestinationBySlug(slug, preview))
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
      return `public_destination_${slug}_${v['destination-list']}`
    }
  }
)
