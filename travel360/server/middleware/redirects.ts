/**
 * 前台重定向中間件：命中「已啟用」的 redirects 記錄時直接回 301/302。
 *
 * 說明：
 * - 只處理 GET / HEAD，且跳過內部路徑（/api、/admin、/_nuxt、/media、/images…），
 *   避免攔截靜態資源與後台接口。
 * - 映射表由 services/redirects.ts 提供，進程內快取 5 秒；命中不到時幾乎零成本。
 * - 任何異常都吞掉（不阻斷正常渲染），必要時在控制台留一行日誌。
 */

import { getRequestURL, sendRedirect } from 'h3'
import { getEnabledRedirectMap, normalizePath } from '../services/redirects'

const SKIP_PREFIXES = [
  '/api',
  '/admin',
  '/_nuxt',
  '/_ipx',
  '/__nuxt',
  '/media',
  '/images',
  '/assets',
  '/.well-known'
]

export default defineEventHandler(async (event) => {
  const method = event.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') return

  const path = getRequestURL(event).pathname
  if (SKIP_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`))) return

  try {
    const map = await getEnabledRedirectMap()
    if (!map.size) return

    const hit = map.get(normalizePath(path))
    if (!hit) return

    return sendRedirect(event, hit.targetPath, hit.statusCode)
  } catch (err) {
    console.error('[redirects] 讀取重定向映射失敗:', err)
  }
})
