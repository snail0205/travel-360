/**
 * 前台目的地詳情：讀 /api/public/destinations/:slug，未初始化 / 未發佈時回退內建資料。
 *
 * 用法（/destination/[slug] 頁面 setup）：
 *   const { destination } = useCmsDestination(slug)  // destination: ComputedRef<ResolvedDestination | null>
 *
 * 回傳的 ResolvedDestination 已包含已解析的 tours / relatedGuides / relatedDestinations；
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 */

import type { ComputedRef, Ref } from 'vue'
import type { ResolvedDestination } from '~~/server/repositories/destination'
import {
  destinations as fallbackDestinations,
  getDestinationBySlug,
  getDestinationGuides,
  getDestinationTours
} from '~/data/destinations'
import type { Destination } from '~/data/destinations'

interface ApiEnvelope<T> {
  data?: T | null
}

/** 把內建資料轉成與 CMS 倉儲相同的結構，供前台模板無差別消費 */
function localToResolved(local: Destination): ResolvedDestination {
  const tours = getDestinationTours(local).map(tour => ({
    id: tour.id,
    title: tour.title,
    imageUrl: tour.imageUrl,
    days: tour.days,
    price: tour.price,
    departureSchedule: tour.departureSchedule
  }))
  const relatedGuides = getDestinationGuides(local).map(guide => ({
    id: guide.id,
    title: guide.title,
    summary: guide.summary,
    imageUrl: guide.imageUrl
  }))
  const relatedDestinations = fallbackDestinations
    .filter(item => item.category === local.category && item.slug !== local.slug)
    .slice(0, 4)
    .map(item => ({ slug: item.slug, name: item.name, nameEn: item.nameEn, image: item.image }))

  return {
    slug: local.slug,
    name: local.name,
    nameEn: local.nameEn,
    category: local.category,
    catalogDestination: local.catalogDestination ?? null,
    extraTourIds: local.extraTourIds ?? [],
    destinationTags: [local.slug],
    image: local.image,
    hero: local.hero ?? '',
    gallery: local.gallery ?? [],
    tagline: local.tagline,
    summary: local.summary,
    keywords: local.keywords,
    intro: local.intro,
    facts: local.facts,
    highlights: local.highlights,
    bestTime: local.bestTime,
    transport: local.transport,
    faqs: local.faqs,
    guideIds: local.guideIds ?? [],
    featured: local.featured === true,
    id: local.slug,
    tours,
    relatedGuides,
    relatedDestinations
  }
}

export function useCmsDestination(slug: Ref<string> | ComputedRef<string>) {
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))
  const request = computed(() => `/api/public/destinations/${slug.value}`)
  const key = computed(() => `cms-destination-${slug.value}`)

  const state = useFetch<ApiEnvelope<ResolvedDestination | null>>(request, { key, query })

  const destination = computed<ResolvedDestination | null>(() => {
    const data = state.data.value?.data ?? null
    if (data) return data
    const local = getDestinationBySlug(slug.value)
    return local ? localToResolved(local) : null
  })

  return {
    destination,
    pending: computed(() => state.pending.value)
  }
}
