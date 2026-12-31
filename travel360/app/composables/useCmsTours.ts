/**
 * 前台旅行團列表：讀 /api/public/tours，未初始化 / 未發佈時回退內建產品目錄。
 *
 * 用法（/category、/high-speed-rail、首頁三段）：
 *   const { tours, stale } = useCmsTours()   // tours: ComputedRef<CmsTourCard[]>
 *
 * A7 新鮮度保護：來源過期（stale=true）時後端不輸出價格與成團狀態
 * （price / departStatusLabel 為 null），頁面據此改顯示中性文案「請向門店查詢」。
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 */

import type { PublicTourCard, PublicTourListResult } from '~~/server/repositories/tours-public'
import { catalogTours } from '~/data/tours'

interface ApiEnvelope<T> {
  data?: T | null
}

/** 卡片所需的展示欄位：與內建 CatalogTour 同構，差別在價格 / 成團狀態可為 null（過期時） */
export interface CmsTourCard {
  id: string
  tourCode: string
  title: string
  subtitle: string
  imageUrl: string
  departureSchedule: string
  days: number
  /** 未來團期最低價（元）；過期或缺價為 null */
  price: number | null
  category: string
  categoryName: string
  destination: string
  rating: number
  /** 可賺取積分（由團費換算）；無價格時為 null */
  points: number | null
  services: string[]
  badge: string
  isFeatured: boolean
  /** 最近團期成團狀態文案；過期或缺資料時為 null */
  departStatusLabel: string | null
  nearestDepartDate: string | null
}

const CATEGORY_LABEL: Record<string, string> = {
  guangdong: '廣東短線',
  'china-long': '中國長線',
  asia: '亞洲系列'
}

function categoryLabel(key: string | null): string {
  return key ? CATEGORY_LABEL[key] ?? '' : ''
}

/** 由團號推導一個穩定的展示評分（CMS 不提供評分，僅為版面展示，非事實資料） */
function ratingFromCode(code: string): number {
  let sum = 0
  for (let i = 0; i < code.length; i++) sum += code.charCodeAt(i)
  return Number((4.6 + (sum % 4) * 0.1).toFixed(1))
}

function toCard(item: PublicTourCard): CmsTourCard {
  const fallbackLabel = categoryLabel(item.categoryKey)
  return {
    id: item.code,
    tourCode: item.code,
    title: item.title,
    subtitle: item.subtitle,
    imageUrl: item.imageUrl,
    departureSchedule: item.departureSchedule,
    days: item.days,
    price: item.price,
    category: item.categoryKey ?? '',
    categoryName: fallbackLabel,
    destination: item.destination || fallbackLabel,
    rating: ratingFromCode(item.code),
    points: item.price != null ? Math.round(item.price / 10) : null,
    services: item.tags,
    badge: item.badge,
    isFeatured: item.isFeatured,
    departStatusLabel: item.departStatusLabel,
    nearestDepartDate: item.nearestDepartDate
  }
}

/** 內建回退：轉成與 CMS 相同結構（價格 / 成團狀態視為可用） */
function fallbackCards(): CmsTourCard[] {
  return catalogTours.map(tour => ({
    id: tour.id,
    tourCode: tour.tourCode,
    title: tour.title,
    subtitle: '',
    imageUrl: tour.imageUrl,
    departureSchedule: tour.departureSchedule,
    days: tour.days,
    price: tour.price,
    category: tour.category,
    categoryName: tour.categoryName,
    destination: tour.destination,
    rating: tour.rating,
    points: tour.points,
    services: tour.services,
    badge: '',
    isFeatured: false,
    departStatusLabel: null,
    nearestDepartDate: null
  }))
}

export function useCmsTours() {
  const route = useRoute()
  const query = computed(() =>
    route.query.preview === '1' ? { limit: '100', preview: '1' } : { limit: '100' }
  )

  const state = useFetch<ApiEnvelope<PublicTourListResult | null>>('/api/public/tours', {
    key: 'cms-tours',
    query
  })

  const data = computed<PublicTourListResult | null>(() => state.data.value?.data ?? null)

  const tours = computed<CmsTourCard[]>(() => {
    const items = data.value?.items
    if (Array.isArray(items) && items.length) return items.map(toCard)
    return fallbackCards()
  })

  return {
    tours,
    /** 是否成功取到 CMS 資料（false 表示當前回退為內建產品目錄） */
    usingCms: computed(() => Boolean(data.value?.items?.length)),
    /** 來源是否過期（A7）；未初始化時的內建回退視為不過期 */
    stale: computed(() => data.value?.stale ?? false),
    fresh: computed(() => data.value?.fresh ?? true),
    lastSuccessAt: computed(() => data.value?.lastSuccessAt ?? null),
    pending: computed(() => state.pending.value)
  }
}
