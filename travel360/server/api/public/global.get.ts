/**
 * GET /api/public/global
 *
 * 前台只讀接口：全局設定（品牌、聯絡方式、社交、SEO 預設、價格免責、攻略作者）。
 * 尚未初始化時 data 為 null，由前台回退到內建預設。
 *
 * 快取：defineCachedEventHandler，cache key 帶 cache_tags 版本號（global），
 * 後台發佈 global 模組時版本 +1 → 下一次請求自然命中新 key。
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { readGlobal } from '../../repositories/global'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

const CACHE_TAGS = ['global']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readGlobal(preview))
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
      return `public_global_${v.global}`
    }
  }
)
