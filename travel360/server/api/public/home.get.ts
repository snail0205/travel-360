/**
 * GET /api/public/home
 *
 * 前台只讀接口：首頁裝修（已發佈的 home 模組，9 類區塊已解析為前台可用資料）。
 * 尚未初始化時 data 為 null，由前台回退到內建首頁版面。
 *
 * 快取：cache key 同時帶 home 與各引用來源的 cache_tags 版本號
 * （tour / 目的地 / 攻略 / FAQ 變更都會讓首頁快取自然失效）。
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { readHome } from '../../repositories/home'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

const CACHE_TAGS = ['home', 'destination-list', 'guide-list', 'faq', 'tours']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readHome(preview))
    } catch (err) {
      return fail(event, err)
    }
  },
  {
    maxAge: 300,
    staleMaxAge: 600,
    shouldBypassCache: event => isPreviewRequest(event),
    getKey: async () => {
      const v = await getCacheTagVersions(CACHE_TAGS)
      return `public_home_${v.home}_${v['destination-list']}_${v['guide-list']}_${v.faq}_${v.tours}`
    }
  }
)
