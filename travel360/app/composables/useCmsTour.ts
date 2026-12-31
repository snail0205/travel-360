/**
 * 前台旅行團詳情：讀 /api/public/tour/:code，未初始化 / 未發佈時回退內建資料。
 *
 * 用法（/tour/[id] 頁面 setup）：
 *   const { tour, stale } = useCmsTour(tourId)   // tour: ComputedRef<CmsTourDetail | null>
 *
 * 合併策略：CMS 為權威來源（標題、圖片、圖集、團期、成團狀態），
 * 內建資料補 CMS 未提供的展示內容（價格以外的評價、評分、賣點等行銷欄位）。
 *
 * A7 新鮮度保護：來源過期（stale=true）時，團期價格（displayPrice）與成團狀態（statusLabel）
 * 由後端置為 null，前端改顯示中性文案「請向門店查詢」。
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 */

import type { ComputedRef, Ref } from 'vue'
import type { PublicDepartureRow, PublicTourDetail } from '~~/server/repositories/tours-public'
import {
  getTourById,
  type ItineraryDay,
  type TourDetail,
  type TourOverview,
  type TourReviews
} from '~/data/tours'

interface ApiEnvelope<T> {
  data?: T | null
}

/** 團期（含過期時的 NaN 保護）：price / statusLabel 於來源過期時為 null */
export interface CmsDateEntry {
  date: string
  price: number | null
  available: boolean
  statusLabel: string | null
  /** price 是否來自來源確認的對外展示價（結構化資料只在確認價時輸出） */
  priceConfirmed: boolean
}

export interface CmsTourDetail extends Omit<TourDetail, 'dates' | 'price'> {
  /** 未來團期最低價（元）；過期或缺價為 null */
  price: number | null
  dates: CmsDateEntry[]
  /** 來源是否過期（A7） */
  stale: boolean
  fresh: boolean
  lastSuccessAt: string | null
}

const UNAVAILABLE_LABELS = ['滿額', '已截止', '售罄', '停售']

const EMPTY_REVIEWS: TourReviews = { score: 0, total: 0, goodRate: 0, summary: [], list: [] }

/** 成團狀態文案 → 是否可報名；狀態未知（過期時為 null）預設可選，改由中性文案說明 */
function departureAvailability(statusLabel: string | null): boolean {
  if (statusLabel == null) return true
  return !UNAVAILABLE_LABELS.some(label => statusLabel.includes(label))
}

function toDateEntry(row: PublicDepartureRow): CmsDateEntry {
  return {
    date: row.departDate,
    price: row.displayPrice,
    available: departureAvailability(row.statusLabel),
    statusLabel: row.statusLabel,
    priceConfirmed: row.priceConfirmed
  }
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function buildDetail(
  code: string,
  cms: PublicTourDetail | null,
  base: TourDetail | undefined
): CmsTourDetail | null {
  if (!cms && !base) return null

  const portal = (cms?.portal ?? {}) as Record<string, unknown>

  const dates: CmsDateEntry[] = cms
    ? cms.departures.map(toDateEntry)
    : (base?.dates ?? []).map(d => ({ date: d.date, price: d.price, available: d.available, statusLabel: null, priceConfirmed: false }))

  const price = cms
    ? dates.reduce<number | null>((min, d) => {
        if (d.price == null) return min
        return min == null || d.price < min ? d.price : min
      }, null)
    : base?.price ?? null

  const baseDays = Number(base?.duration.match(/\d+/)?.[0] ?? 0)
  const days = cms?.days || baseDays || (typeof portal.days === 'number' ? portal.days : 0)

  const tags = cms?.tags.length
    ? cms.tags.map(tag => tag.name)
    : base?.tags ?? asStringArray(portal.tags)

  const gallery = cms?.gallery.length
    ? cms.gallery
    : base?.gallery ?? asStringArray(portal.gallery)

  return {
    id: code,
    code,
    title: cms?.title || base?.title || '',
    subtitle: cms?.subtitle || base?.subtitle || '',
    image: cms?.imageUrl || base?.image || '',
    duration: `${days}天`,
    category: base?.category ?? cms?.categoryKey ?? '',
    price,
    originalPrice: base?.originalPrice,
    tags,
    highlight: base?.highlight ?? '',
    departure: base?.departure ?? '',
    rating: base?.rating ?? 0,
    sold: base?.sold ?? 0,
    gallery,
    highlights: base?.highlights ?? asStringArray(portal.highlights),
    meetingPoint: base?.meetingPoint ?? '',
    overview: base?.overview ?? (portal.overview as TourOverview),
    itinerary: base?.itinerary ?? ((portal.itinerary as ItineraryDay[]) ?? []),
    inclusions: base?.inclusions ?? asStringArray(portal.inclusions),
    exclusions: base?.exclusions ?? asStringArray(portal.exclusions),
    notes: base?.notes ?? asStringArray(portal.notes),
    reviews: base?.reviews ?? EMPTY_REVIEWS,
    dates,
    stale: cms?.stale ?? false,
    fresh: cms?.fresh ?? true,
    lastSuccessAt: cms?.lastSuccessAt ?? null
  }
}

export function useCmsTour(code: Ref<string> | ComputedRef<string>) {
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))
  const request = computed(() => `/api/public/tour/${code.value}`)
  const key = computed(() => `cms-tour-${code.value}`)

  const state = useFetch<ApiEnvelope<PublicTourDetail | null>>(request, { key, query })

  const tour = computed<CmsTourDetail | null>(() =>
    buildDetail(code.value, state.data.value?.data ?? null, getTourById(code.value))
  )

  return {
    tour,
    stale: computed(() => tour.value?.stale ?? false),
    pending: computed(() => state.pending.value)
  }
}
