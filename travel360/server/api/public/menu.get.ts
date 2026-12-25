/**
 * GET /api/public/menu
 *
 * 前台只讀接口：導航菜單（已發佈的 nav 模組，含兩級項目，已解析為站內路徑）。
 * 尚未初始化時 data 為 null，由前台回退到內建菜單。
 *
 * 快取：cache key 帶 cache_tags 版本號（menu）。?preview=1 改讀草稿並禁用快取。
 */

import { readMenu } from '../../repositories/nav'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

const CACHE_TAGS = ['menu']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readMenu(preview))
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
      return `public_menu_${v.menu}`
    }
  }
)
