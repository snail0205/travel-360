import { getSiteUrl } from '../utils/site'
import { seoCacheKey } from '../utils/seo-cache'
import { readModuleDoc } from '../repositories/module'

// 執行期讀 CMS 已發佈快照輸出 llms.txt；快取 key 帶全站內容 cache_tags 版本號，發佈後自然失效。
export default defineCachedEventHandler(
  async (event) => {
    const siteUrl = getSiteUrl(event)
    setResponseHeader(event, 'Content-Type', 'text/markdown; charset=utf-8')

    // SEO / GEO 工作台可自訂 llms.txt 內容或關閉輸出；未配置時沿用系統自動生成。
    try {
      const seoDoc = await readModuleDoc('seo', false)
      const llms = (seoDoc?.llms ?? {}) as Record<string, unknown>
      if (llms.enabled === false) {
        throw createError({ statusCode: 404, statusMessage: 'llms.txt 已停用' })
      }
      const custom = typeof llms.content === 'string' ? llms.content.trim() : ''
      if (custom) return `${custom}\n`
    } catch (err) {
      if ((err as { statusCode?: number })?.statusCode === 404) throw err
      // 讀庫失敗時回退系統自動生成
    }

    return await buildLlmsTxt(siteUrl)
  },
  {
    maxAge: 3600,
    staleMaxAge: 86400,
    getKey: () => seoCacheKey('seo_llms')
  }
)
