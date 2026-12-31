/**
 * GET /api/public/guides
 *
 * 前台只讀接口：已發佈攻略清單（首頁「出行全攻略」卡片所需欄位）。
 * 尚未初始化 / 未發佈時 data 為 null，由前台回退內建資料（app/data/tours.ts）。
 *
 * 快取：cache key 帶 cache_tags 版本號（guide-list；任一攻略發佈/撤回都會遞增），
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { readGuideList } from '../../repositories/guide'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

const CACHE_TAGS = ['guide-list']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readGuideList(preview))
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
      return `public_guides_${v['guide-list']}`
    }
  }
)
