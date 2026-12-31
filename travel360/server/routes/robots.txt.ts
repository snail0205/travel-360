import { getSiteUrl } from '../utils/site'
import { readModuleDoc } from '../repositories/module'

const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-Web',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot'
]

export default defineEventHandler(async (event) => {
  const siteUrl = getSiteUrl(event)
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')

  // 後台 SEO / GEO 工作台已發佈自訂 robots.txt 時優先輸出；
  // 未配置（或模組尚未發佈）時沿用原有預設規則。
  try {
    const seoDoc = await readModuleDoc('seo', false)
    const crawling = (seoDoc?.crawling ?? {}) as Record<string, unknown>
    const custom = typeof crawling.robots === 'string' ? crawling.robots.trim() : ''
    if (custom) return `${custom}\n`
  } catch {
    // 讀庫失敗時回退預設 robots.txt
  }

  const lines: string[] = [
    'User-Agent: *',
    'Content-Signal: ai-train=yes, search=yes, ai-input=yes',
    'Allow: /',
    '',
    '# AI 搜尋與助理爬蟲：全部開放抓取'
  ]

  for (const bot of AI_CRAWLERS) {
    lines.push('', `User-Agent: ${bot}`, 'Allow: /')
  }

  lines.push('', `Sitemap: ${siteUrl}/sitemap.xml`, '')
  return lines.join('\n')
})
