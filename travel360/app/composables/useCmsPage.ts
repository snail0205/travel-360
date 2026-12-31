/**
 * 前台單頁資料：讀 /api/public/pages/:code，未初始化 / 未發佈時回退內建文案。
 *
 * 三個固定頁面（about-us / privacy / terms）的既有文案已在 app/data/pages.ts 落成常量，
 * 這裡做「庫為準、缺資料用內建補齊」：
 *   - 庫未發佈 → 整份回退內建文案（已轉成區塊文檔）
 *   - 庫已發佈 → 以庫為準，僅用 normalizePageDoc 補齊缺欄位
 *
 * 用法（頁面 setup）：
 *   const { page } = useCmsPage('about-us')                 // page: ComputedRef<BlocksPageDoc | null>
 */

import type { MaybeRefOrGetter } from 'vue'
import type { ResolvedPage } from '~~/server/repositories/page'
import { defaultPageDoc } from '~/data/pages'
import { normalizePageDoc, type PageDoc } from '../../shared/cms/pages'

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
    return normalizePageDoc(raw, fallback?.code ?? code, fallback?.slug ?? code)
  })

  return {
    page,
    pending: computed(() => state.pending.value)
  }
}

/**
 * 通用動態路由用：依對外路徑（slug）讀取單個已發佈頁面。
 *
 * 未發佈 / 不存在的 slug 一律回傳 null，由前台（app/pages/[...slug].vue）按 404 處理。
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 *
 * 用法：
 *   const { page, state } = useCmsPageBySlug(slug)
 *   await state                       // 首次取數完成後才能判斷是否 404
 *   if (!page.value) throw createError({ statusCode: 404 })
 */
export function useCmsPageBySlug(slug: MaybeRefOrGetter<string>) {
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))
  const resolved = computed(() => toValue(slug))

  const state = useFetch<ApiEnvelope<ResolvedPage>>(
    () => `/api/public/pages/by-slug/${encodeURIComponent(resolved.value)}`,
    {
      key: computed(() => `cms-page-slug-${resolved.value}`),
      query,
      // 空 slug（多段路徑 / 系統前綴）不發請求，由前台直接判 404
      enabled: computed(() => Boolean(resolved.value))
    }
  )

  const page = computed<PageDoc | null>(() => {
    const raw = state.data.value?.data?.doc ?? null
    if (!raw) return null
    return normalizePageDoc(raw, '', resolved.value)
  })

  return {
    page,
    state,
    pending: computed(() => state.pending.value)
  }
}
