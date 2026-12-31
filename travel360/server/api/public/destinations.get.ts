/**
 * GET /api/public/destinations
 *
 * 前台只讀接口：已發佈目的地清單（樞紐頁 /destination 卡片所需欄位 + 精選行程數）。
 * 尚未初始化 / 未發佈時 data 為 null，由前台回退內建資料（app/data/destinations.ts）。
 *
 * 快取：cache key 帶 cache_tags 版本號（destination-list；任一目的地發佈/撤回都會遞增），
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { readDestinationList } from '../../repositories/destination'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

const CACHE_TAGS = ['destination-list']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readDestinationList(preview))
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
      return `public_destinations_${v['destination-list']}`
    }
  }
)
