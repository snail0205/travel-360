/**
 * 全站埋點唯一出口（業務說明書 §14；方案 §15.1）。
 *
 * 事件固定為 8 個（見 TRACK_EVENTS），參數命名統一，避免各組件各寫一套：
 *   - placement：入口位置（必填）
 *   - tour_code / tour_title：產品相關事件
 *   - keyword：search
 *   - category：filter_apply
 *   - target：banner / cta 識別
 *   - value：價格等數值
 *   - href：外鏈（WhatsApp / 電話）
 *   UTM（utm_source / medium / campaign / content / term）自動從當前網址帶入。
 *
 * 帳號未接入（NUXT_PUBLIC_GA4_ID 為空）時不載入任何第三方腳本，事件僅輸出到控制台，
 * 介面不變；接入後填 ID 即可上報，不改業務代碼。所有上報皆為「先開連結、後異步上報」，
 * 統計失敗不阻塞 WhatsApp / 電話跳轉。
 */

import { sendGaEvent, sendMetaEvent } from '~/utils/analytics'

export const TRACK_EVENTS = {
  pageView: 'page_view',
  viewItem: 'view_item',
  search: 'search',
  filterApply: 'filter_apply',
  whatsappClick: 'whatsapp_click',
  phoneClick: 'phone_click',
  ctaClick: 'cta_click',
  bannerClick: 'banner_click'
} as const

export type TrackEventName = (typeof TRACK_EVENTS)[keyof typeof TRACK_EVENTS]

export interface TrackInput {
  /** 入口位置標記（必填） */
  placement: string
  /** 團號（產品相關事件） */
  tourCode?: string
  /** 產品名稱 */
  tourTitle?: string
  /** 搜尋關鍵詞（search） */
  keyword?: string
  /** 分類 / 篩選鍵（filter_apply） */
  category?: string
  /** 標的識別（banner / cta） */
  target?: string
  /** 數值（價格、人數等） */
  value?: number
  /** 外鏈地址 */
  href?: string
  /** 其他附加參數 */
  extra?: Record<string, string | number | boolean | undefined>
}

type TrackInputWithoutPlacement = Omit<TrackInput, 'placement'> & { placement?: string }

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const

export function useTrack() {
  const route = useRoute()
  const config = useRuntimeConfig().public

  function utmParams(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const key of UTM_KEYS) {
      const raw = route.query[key]
      const value = Array.isArray(raw) ? raw[0] : raw
      if (typeof value === 'string' && value) out[key] = value
    }
    return out
  }

  function buildPayload(input: TrackInput): Record<string, unknown> {
    return {
      ...input.extra,
      placement: input.placement,
      ...(input.tourCode ? { tour_code: input.tourCode } : {}),
      ...(input.tourTitle ? { tour_title: input.tourTitle } : {}),
      ...(input.keyword ? { search_term: input.keyword } : {}),
      ...(input.category ? { category: input.category } : {}),
      ...(input.target ? { target: input.target } : {}),
      ...(input.value !== undefined ? { value: input.value } : {}),
      ...(input.href ? { link_url: input.href } : {}),
      page_path: route.fullPath,
      ...utmParams()
    }
  }

  function track(event: TrackEventName, input: TrackInput): void {
    const payload = buildPayload(input)
    sendGaEvent(event, payload)
    // 帳號未接入時僅輸出到控制台，便於本地逐個入口驗證事件與參數
    if (import.meta.dev && !config.ga4Id) {
      console.debug('[track]', event, payload)
    }
  }

  return {
    events: TRACK_EVENTS,
    track,

    /** 頁面瀏覽：GA4 page_view + Meta PageView（SPA 路由切換由 plugin 補發） */
    pageView(pageTitle?: string) {
      sendGaEvent(TRACK_EVENTS.pageView, {
        page_path: route.fullPath,
        page_location: import.meta.client ? window.location.href : undefined,
        page_title: pageTitle || (import.meta.client ? document.title : ''),
        ...utmParams()
      })
      sendMetaEvent('PageView')
    },

    /** 產品詳情瀏覽 */
    viewItem(input: TrackInputWithoutPlacement) {
      track(TRACK_EVENTS.viewItem, { placement: 'tour-detail', ...input })
    },

    /** 站內搜尋提交 */
    search(keyword: string, placement = 'search') {
      track(TRACK_EVENTS.search, { placement, keyword })
    },

    /** 篩選條件套用 */
    filterApply(category: string, placement = 'filter') {
      track(TRACK_EVENTS.filterApply, { placement, category })
    },

    /** WhatsApp 點擊：GA4 whatsapp_click + Meta Contact */
    whatsappClick(input: TrackInputWithoutPlacement) {
      track(TRACK_EVENTS.whatsappClick, { placement: 'whatsapp', ...input })
      sendMetaEvent('Contact', {
        ...(input.value !== undefined ? { value: input.value, currency: 'HKD' } : {})
      })
    },

    /** 電話點擊 */
    phoneClick(phone: string, placement = 'phone') {
      track(TRACK_EVENTS.phoneClick, { placement, href: `tel:${phone}` })
    },

    /** 一般 CTA 點擊 */
    ctaClick(input: TrackInputWithoutPlacement) {
      track(TRACK_EVENTS.ctaClick, { placement: 'cta', ...input })
    },

    /** Banner / 海報點擊 */
    bannerClick(input: TrackInputWithoutPlacement) {
      track(TRACK_EVENTS.bannerClick, { placement: 'banner', ...input })
    }
  }
}
