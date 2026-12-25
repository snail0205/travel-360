/**
 * GET /api/public/faq?scope=all|rail|tour|custom
 *
 * 前台只讀接口：已發佈的 FAQ 分組（含題目清單）。
 * 不帶 scope 時返回全部分組；尚未初始化 / 未發佈時 data 為 null，由前台回退內建問答。
 *
 * 快取：cache key 帶 cache_tags 版本號（faq）與 scope，
 * 後台發佈 / 撤回任一 FAQ 分組時 faq 版本 +1 → 下一次請求命中新 key。
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { getQuery } from 'h3'
import { isFaqScope } from '../../../shared/cms/faqs'
import { readFaqGroups } from '../../repositories/faq'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      const rawScope = getQuery(event).scope
      const scope = typeof rawScope === 'string' && isFaqScope(rawScope) ? rawScope : undefined
      return ok(await readFaqGroups(scope, preview))
    } catch (err) {
      return fail(event, err)
    }
  },
  {
    maxAge: 300,
    staleMaxAge: 600,
    shouldBypassCache: event => isPreviewRequest(event),
    getKey: async (event) => {
      const rawScope = getQuery(event).scope
      const scope = typeof rawScope === 'string' && rawScope ? rawScope : 'all-groups'
      const v = await getCacheTagVersions(['faq'])
      return `public_faq_${scope}_${v.faq}`
    }
  }
)
