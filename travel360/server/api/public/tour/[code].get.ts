/**
 * GET /api/public/tour/:code
 *
 * 前台只讀接口：單個產品詳情（營銷 + 門戶詳情 + 團期，含 fresh 标志）。
 * 過期保護：fresh=false 時團期的價格與成團狀態為 null，前端展示中性文案
 * 「請向門店查詢 / 價格以確認時為準」。
 * 找不到（未上架 / 已下架 / 不存在）時 data 為 null。
 *
 * 快取：cache key 帶 cache_tags 版本號（tour-list；同步提交時遞增），
 * ?preview=1（僅登入管理員）繞過 is_visible 過濾並禁用快取與索引。
 */

import { getRouterParam } from 'h3'
import { readPublicTourDetail } from '../../../repositories/tours-public'
import { getCacheTagVersions } from '../../../services/cache-tags'
import { fail, ok } from '../../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../../utils/preview'

const CACHE_TAGS = ['tour-list']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const code = getRouterParam(event, 'code') || ''
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readPublicTourDetail(code, preview))
    } catch (err) {
      return fail(event, err)
    }
  },
  {
    maxAge: 300,
    staleMaxAge: 600,
    shouldBypassCache: event => isPreviewRequest(event),
    getKey: async (event) => {
      const code = getRouterParam(event, 'code') || ''
      const v = await getCacheTagVersions(CACHE_TAGS)
      return `public_tour_${code}_${v['tour-list']}`
    }
  }
)
