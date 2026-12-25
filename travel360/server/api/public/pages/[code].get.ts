/**
 * GET /api/public/pages/:code
 *
 * 前台只讀接口：單個頁面的已發佈文檔（about-us / privacy / terms）。
 * 尚未初始化 / 未發佈時 data 為 null，由前台回退到內建文案。
 *
 * 快取：cache key 帶 page-code:<code> 的 cache_tags 版本號，
 * 後台發佈 / 撤回該頁面時版本 +1 → 下一次請求自然命中新 key。
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { getRouterParam } from 'h3'
import { readPage } from '../../../repositories/page'
import { getCacheTagVersions } from '../../../services/cache-tags'
import { fail, ok } from '../../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../../utils/preview'

export default defineCachedEventHandler(
  async (event) => {
    try {
      const code = getRouterParam(event, 'code') || ''
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readPage(code, preview))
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
      const tag = `page-code:${code}`
      const v = await getCacheTagVersions([tag])
      return `public_page_${code}_${v[tag]}`
    }
  }
)
