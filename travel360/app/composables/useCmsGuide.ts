/**
 * 前台攻略詳情：讀 /api/public/guides/:slug，未初始化 / 未發佈時回退內建資料。
 *
 * 用法（/guide/[id] 頁面 setup）：
 *   const { guide } = useCmsGuide(slug)   // guide: ComputedRef<ResolvedGuide | null>
 *
 * 回傳的 ResolvedGuide 已包含已解析的 relatedTours（關聯行程）與還原後的圖片路徑；
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 */

import type { ComputedRef, Ref } from 'vue'
import type { ResolvedGuide } from '~~/server/repositories/guide'
import { getGuideById, getTourById } from '~/data/tours'
import type { Guide } from '~/data/tours'

interface ApiEnvelope<T> {
  data?: T | null
}

/** 把內建資料轉成與 CMS 倉儲相同的結構，供前台模板無差別消費 */
function localToResolved(local: Guide): ResolvedGuide {
  const relatedTours = (local.relatedTourIds ?? [])
    .map(id => getTourById(id))
    .filter((tour): tour is NonNullable<typeof tour> => !!tour)
    .map(tour => ({
      id: tour.id,
      title: tour.title,
      imageUrl: tour.image,
      days: Number(tour.duration.match(/\d+/)?.[0] ?? 0),
      price: tour.price,
      departureSchedule: tour.departure
    }))

  return {
    slug: local.id,
    title: local.title,
    imageUrl: local.imageUrl,
    summary: local.summary,
    tags: local.tags,
    publishedDate: local.publishedAt,
    featured: false,
    sort: 0,
    seo: { title: null, description: null },
    lead: local.lead,
    sections: local.sections,
    faqs: local.faqs,
    relatedTourIds: local.relatedTourIds ?? [],
    spots: local.spots ?? [],
    itinerary: local.itinerary ?? [],
    reviews: local.reviews ?? [],
    id: local.id,
    relatedTours
  }
}

export function useCmsGuide(slug: Ref<string> | ComputedRef<string>) {
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))
  const request = computed(() => `/api/public/guides/${slug.value}`)
  const key = computed(() => `cms-guide-${slug.value}`)

  const state = useFetch<ApiEnvelope<ResolvedGuide | null>>(request, { key, query })

  const guide = computed<ResolvedGuide | null>(() => {
    const data = state.data.value?.data ?? null
    if (data) return data
    const local = getGuideById(slug.value)
    return local ? localToResolved(local) : null
  })

  return {
    guide,
    pending: computed(() => state.pending.value)
  }
}
