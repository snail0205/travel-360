import { getSiteUrl } from '../utils/site'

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

export default defineEventHandler((event) => {
  const siteUrl = getSiteUrl(event)
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')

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
