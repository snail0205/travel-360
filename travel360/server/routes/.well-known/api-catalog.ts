import { getSiteUrl } from '../../utils/site'
import { seoCacheKey } from '../../utils/seo-cache'

// 執行期輸出 API 目錄（同步函式）；快取 key 帶全站內容 cache_tags 版本號，發佈後自然失效。
export default defineCachedEventHandler(
  (event) => {
    const siteUrl = getSiteUrl(event)
    setResponseHeader(event, 'Content-Type', 'application/linkset+json; charset=utf-8')
    return buildApiCatalog(siteUrl)
  },
  {
    maxAge: 3600,
    staleMaxAge: 86400,
    getKey: () => seoCacheKey('seo_api_catalog')
  }
)
