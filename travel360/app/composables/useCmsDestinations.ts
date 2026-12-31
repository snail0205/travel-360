/**
 * 前台目的地樞紐列表：讀 /api/public/destinations，未初始化 / 未發佈時回退內建資料。
 *
 * 用法（/destination 頁面 setup）：
 *   const { destinations } = useCmsDestinations()   // destinations: ComputedRef<ResolvedDestinationListItem[]>
 *
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 */

import type { ResolvedDestinationListItem } from '~~/server/repositories/destination'
import { destinations as fallbackDestinations, getDestinationTours } from '~/data/destinations'

interface ApiEnvelope<T> {
  data?: T | null
}

export function useCmsDestinations() {
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))

  const state = useFetch<ApiEnvelope<ResolvedDestinationListItem[]>>('/api/public/destinations', {
    key: 'cms-destinations',
    query
  })

  const destinations = computed<ResolvedDestinationListItem[]>(() => {
    const data = state.data.value?.data
    if (Array.isArray(data) && data.length) return data
    return fallbackDestinations.map(destination => ({
      id: destination.slug,
      slug: destination.slug,
      name: destination.name,
      nameEn: destination.nameEn,
      category: destination.category,
      image: destination.image,
      tagline: destination.tagline,
      summary: destination.summary,
      highlightsCount: destination.highlights.length,
      tourCount: getDestinationTours(destination).length,
      featured: destination.featured === true
    }))
  })

  return {
    destinations,
    pending: computed(() => state.pending.value)
  }
}
