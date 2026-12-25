/**
 * GET /api/public/footer
 *
 * 前台只讀接口：頁腳（已發佈的 footer 模組，含分組與連結，已解析為站內路徑）。
 * 尚未初始化時 data 為 null，由前台回退到內建頁腳。
 *
 * 快取：cache key 帶 cache_tags 版本號（footer）。?preview=1 改讀草稿並禁用快取。
 */

import { readFooter } from '../../repositories/footer'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

const CACHE_TAGS = ['footer']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readFooter(preview))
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
      return `public_footer_${v.footer}`
    }
  }
)
