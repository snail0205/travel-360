/**
 * GET /api/public/search?q=&type=&page=&pageSize=
 *
 * 前台只讀接口：站內搜索（需求文檔 §12 P1）。
 * - 配置來自 cms_modules.key='search' 的已發佈版本（見 repositories/search.ts）。
 * - q 為關鍵詞；type 可限定單一內容範圍（tours/destinations/guides/faq/pages/branches）。
 * - page / pageSize 控制分頁，pageSize 由倉儲層夾到 1–50。
 * - 配置未啟用或 q 為空時返回空結果（仍帶配置元信息，供前台展示開關與佔位文案）。
 *
 * 快取：cache key 帶 cache_tags 版本號（search；發佈 / 撤回站內搜索配置時 +1）與查詢參數，
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { getQuery } from 'h3'
import { isSearchScopeType } from '../../../shared/cms/search'
import { searchSite } from '../../repositories/search'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok, toPositiveInt } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

const CACHE_TAGS = ['search']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const query = getQuery(event)
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)

      const q = typeof query.q === 'string' ? query.q : ''
      const rawType = query.type
      const type = typeof rawType === 'string' && isSearchScopeType(rawType) ? rawType : undefined

      return ok(await searchSite({
        q,
        type,
        page: toPositiveInt(query.page),
        pageSize: toPositiveInt(query.pageSize),
        preview
      }))
    } catch (err) {
      return fail(event, err)
    }
  },
  {
    maxAge: 300,
    staleMaxAge: 600,
    shouldBypassCache: event => isPreviewRequest(event),
    getKey: async (event) => {
      const query = getQuery(event)
      const v = await getCacheTagVersions(CACHE_TAGS)
      const q = typeof query.q === 'string' ? query.q : ''
      const type = typeof query.type === 'string' ? query.type : ''
      const page = toPositiveInt(query.page) ?? 1
      const pageSize = toPositiveInt(query.pageSize) ?? ''
      return `public_search_${q}_${type}_${page}_${pageSize}_${v.search}`
    }
  }
)
