/**
 * 前台公開接口的預覽支持（方案 §6.4）。
 *
 * 僅登入管理員可用：請求帶 ?preview=1 且帶有效會話 Cookie 時，讀「草稿」快照，
 * 並補上 X-Robots-Tag: noindex, nofollow 與 Cache-Control: no-store（禁索引、禁快取）。
 * 未登入、或非 preview 的請求一律走正常路徑（已發佈 + 可快取）。
 *
 * 注意：現有 admin-auth 中間件只守 /api/admin，/api/public 的預覽鑑權在此自行完成。
 */

import type { H3Event } from 'h3'
import { getCookie, getQuery, setResponseHeader } from 'h3'
import { getSessionUser, SESSION_COOKIE } from '../services/auth'

const PREVIEW_CONTEXT_KEY = 'cmsPreview'

export async function isPreviewRequest(event: H3Event): Promise<boolean> {
  // 記憶到 event.context：defineCachedEventHandler 命中 shouldBypassCache 後，
  // 會在內部代理 event 上呼叫 handler，而代理 event 拿不到 Cookie 請求頭；
  // 但 context 與原始請求共享，故只需判一次、兩處一致。
  const memo = event.context[PREVIEW_CONTEXT_KEY]
  if (typeof memo === 'boolean') return memo

  const flag = getQuery(event).preview
  let result = false
  if (flag === '1' || flag === 'true') {
    const token = getCookie(event, SESSION_COOKIE)
    if (token) result = (await getSessionUser(token)) !== null
  }
  event.context[PREVIEW_CONTEXT_KEY] = result
  return result
}

/** 預覽響應頭：禁止搜尋引擎索引與任何層級快取 */
export function setPreviewHeaders(event: H3Event): void {
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  setResponseHeader(event, 'Cache-Control', 'no-store')
}
