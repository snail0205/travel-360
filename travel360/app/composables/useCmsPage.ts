/**
 * 前台單頁資料：讀 /api/public/pages/:code，未初始化 / 未發佈時回退內建文案。
 *
 * 三個固定頁面（about-us / privacy / terms）的既有文案已在 app/data/pages.ts 落成常量，
 * 這裡做「庫為準、缺欄位用內建補齊」的合併：CMS 尚未灌入時整份回退，已灌入時整份以庫為準。
 *
 * 用法（頁面 setup）：
 *   const { page } = useCmsPage('about-us')                 // page: ComputedRef<PageDoc | null>
 *   const about = computed(() => (page.value?.template === 'about' ? page.value : aboutPage))
 */

import type { ResolvedPage } from '~~/server/repositories/page'
import { defaultPageDoc, mergeAboutDoc, mergeLegalDoc } from '~/data/pages'
import type { PageDoc } from '../../shared/cms/pages'

interface ApiEnvelope<T> {
  data?: T | null
}

export function useCmsPage(code: string) {
  // 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))

  const state = useFetch<ApiEnvelope<ResolvedPage>>(`/api/public/pages/${code}`, {
    key: `cms-page-${code}`,
    query
  })

  const page = computed<PageDoc | null>(() => {
    const fallback = defaultPageDoc(code)
    const raw = state.data.value?.data?.doc ?? null
    if (!raw) return fallback

    if (raw.template === 'legal') {
      const base = fallback && fallback.template === 'legal' ? fallback : null
      return base ? mergeLegalDoc(base, raw) : raw
    }
    if (raw.template === 'about') return mergeAboutDoc(raw)
    return fallback
  })

  return {
    page,
    pending: computed(() => state.pending.value)
  }
}
