/**
 * GET /api/public/tours?cat=&tag=&featured=&limit=
 *
 * 前台只讀接口：已上架產品清單（僅 is_visible 且未 removed；分類已映射由投影決定）。
 * 過期保護：fresh=false 時 price 與成團狀態為 null，前端展示中性文案。
 * 尚未初始化時 data 為 null，由前台回退內建資料。
 *
 * 快取：cache key 帶 cache_tags 版本號（tour-list；同步提交時遞增），
 * ?preview=1（僅登入管理員）繞過 is_visible 過濾並禁用快取與索引。
 */

import { getQuery } from 'h3'
import { readPublicTourList } from '../../../repositories/tours-public'
import { getCacheTagVersions } from '../../../services/cache-tags'
import { fail, ok, toPositiveInt } from '../../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../../utils/preview'

const CACHE_TAGS = ['tour-list']

export default defineCachedEventHandler(
  async (event) => {
    try {
      const query = getQuery(event)
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      const data = await readPublicTourList({
        cat: typeof query.cat === 'string' && query.cat ? query.cat : undefined,
        tag: typeof query.tag === 'string' && query.tag ? query.tag : undefined,
        featured: query.featured === 'true',
        limit: toPositiveInt(query.limit),
        preview
      })
      return ok(data)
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
      const cat = typeof query.cat === 'string' ? query.cat : ''
      const tag = typeof query.tag === 'string' ? query.tag : ''
      const featured = query.featured === 'true' ? '1' : '0'
      const limit = toPositiveInt(query.limit) ?? ''
      return `public_tours_${cat}_${tag}_${featured}_${limit}_${v['tour-list']}`
    }
  }
)
