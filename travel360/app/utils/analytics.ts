// 全站埋點底層發送器：統一封裝 GA4（gtag）與 Meta Pixel（fbq）。
// 未配置對應 ID 或腳本被攔截時安全跳過，不拋錯；
// 上層業務事件一律經由 composables/useTrack.ts 出口調用，勿在組件內直接使用本檔。

type AnalyticsParams = Record<string, unknown>

interface AnalyticsWindow extends Window {
  gtag?: (...args: unknown[]) => void
  fbq?: (...args: unknown[]) => void
  dataLayer?: unknown[]
}

function analyticsWindow(): AnalyticsWindow | undefined {
  if (!import.meta.client) return undefined
  return window as AnalyticsWindow
}

export function sendGaEvent(event: string, params: AnalyticsParams = {}) {
  const w = analyticsWindow()
  if (!w) return
  if (typeof w.gtag === 'function') {
    w.gtag('event', event, params)
    return
  }
  // gtag 腳本尚未載入時退回 dataLayer 隊列，等腳本就緒後由 gtag 消費
  if (Array.isArray(w.dataLayer)) w.dataLayer.push(['event', event, params])
}

export function sendMetaEvent(event: string, params: AnalyticsParams = {}) {
  const w = analyticsWindow()
  if (!w || typeof w.fbq !== 'function') return
  w.fbq('track', event, params)
}
