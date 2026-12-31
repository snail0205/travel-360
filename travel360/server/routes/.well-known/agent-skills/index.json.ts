import { getSiteUrl } from '../../../utils/site'
import { seoCacheKey } from '../../../utils/seo-cache'

// 執行期讀 CMS 已發佈快照輸出 Agent 技能索引；快取 key 帶全站內容 cache_tags 版本號，發佈後自然失效。
export default defineCachedEventHandler(
  async (event) => {
    const siteUrl = getSiteUrl(event)
    setResponseHeader(event, 'Content-Type', 'application/json; charset=utf-8')
    return await buildAgentSkillsIndex(siteUrl)
  },
  {
    maxAge: 3600,
    staleMaxAge: 86400,
    getKey: () => seoCacheKey('seo_agent_skills')
  }
)
