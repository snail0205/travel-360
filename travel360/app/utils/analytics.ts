// 全站埋點輔助：統一封裝 GA4（gtag）與 Meta Pixel（fbq），
// 未配置對應 ID 或腳本被攔截時安全跳過，不拋錯。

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

export function trackPageView(fullPath: string, title?: string) {
  const w = analyticsWindow()
  if (!w) return
  sendGaEvent('page_view', {
    page_path: fullPath,
    page_location: w.location.href,
    page_title: title || document.title
  })
  sendMetaEvent('PageView')
}

export interface WhatsAppClickParams {
  /** 入口位置標記，來自元素上的 data-track-placement */
  placement: string
  /** 團號（僅產品詳情） */
  tourCode?: string
  /** 產品名稱（僅產品詳情） */
  tourTitle?: string
  /** 按人數算出的預估團費（僅產品詳情） */
  value?: number
  /** 實際點擊的連結 */
  href?: string
}

/** WhatsApp 點擊：GA4 whatsapp_click + Meta Contact */
export function trackWhatsAppClick(params: WhatsAppClickParams) {
  sendGaEvent('whatsapp_click', {
    placement: params.placement,
    ...(params.tourCode ? { tour_code: params.tourCode } : {}),
    ...(params.tourTitle ? { tour_title: params.tourTitle } : {}),
    ...(params.value !== undefined ? { value: params.value } : {}),
    ...(params.href ? { link_url: params.href } : {})
  })
  sendMetaEvent('Contact', {
    ...(params.value !== undefined ? { value: params.value, currency: 'HKD' } : {})
  })
}

/** 電話點擊：GA4 tel_click */
export function trackTelClick(phone: string, placement: string) {
  sendGaEvent('tel_click', { phone, placement })
}
