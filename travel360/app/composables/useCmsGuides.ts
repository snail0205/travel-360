/**
 * 前台攻略列表：讀 /api/public/guides，未初始化 / 未發佈時回退內建資料。
 *
 * 用法（首頁「出行全攻略」區塊）：
 *   const { guides } = useCmsGuides()   // guides: ComputedRef<ResolvedGuideListItem[]>
 *
 * 回傳欄位與 app/data/tours.ts 的 Guide 卡片欄位一致，GuideSection 可直接消費。
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 */

import type { ResolvedGuideListItem } from '~~/server/repositories/guide'
import { guides as fallbackGuides } from '~/data/tours'

interface ApiEnvelope<T> {
  data?: T | null
}

export function useCmsGuides() {
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))

  const state = useFetch<ApiEnvelope<ResolvedGuideListItem[]>>('/api/public/guides', {
    key: 'cms-guides',
    query
  })

  const guides = computed<ResolvedGuideListItem[]>(() => {
    const data = state.data.value?.data
    if (Array.isArray(data) && data.length) return data
    return fallbackGuides.map(guide => ({
      id: guide.id,
      slug: guide.id,
      title: guide.title,
      summary: guide.summary,
      imageUrl: guide.imageUrl,
      tags: guide.tags,
      publishedDate: guide.publishedAt,
      featured: false
    }))
  })

  return {
    guides,
    pending: computed(() => state.pending.value)
  }
}
