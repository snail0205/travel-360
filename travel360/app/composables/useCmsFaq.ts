/**
 * 前台 FAQ 資料：讀 /api/public/faq?scope=，未初始化 / 未發佈時回退內建問答。
 *
 * 用法（頁面 setup）：
 *   const { groups } = useCmsFaq('all', faqGroups)   // groups: ComputedRef<FaqGroup[]>
 *
 * 回傳型別與 app/data/faqs.ts 的 FaqGroup 一致，FaqSection 與 /faq 可直接使用。
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 */

import type { ResolvedFaqGroup } from '~~/server/repositories/faq'
import type { FaqScope } from '../../shared/cms/faqs'
import type { FaqGroup } from '~/data/faqs'

interface ApiEnvelope<T> {
  data?: T | null
}

export function useCmsFaq(scope: FaqScope, fallback: FaqGroup[]) {
  const route = useRoute()
  const query = computed(() => ({
    scope,
    ...(route.query.preview === '1' ? { preview: '1' } : {})
  }))

  const state = useFetch<ApiEnvelope<ResolvedFaqGroup[]>>('/api/public/faq', {
    key: `cms-faq-${scope}`,
    query
  })

  const groups = computed<FaqGroup[]>(() => {
    const data = state.data.value?.data
    if (!Array.isArray(data) || !data.length) return fallback
    return data.map(group => ({
      category: group.category,
      items: group.items.map(item => ({ q: item.q, a: item.a }))
    }))
  })

  return {
    groups,
    pending: computed(() => state.pending.value)
  }
}
