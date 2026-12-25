/**
 * 前台「全站外殼」資料：導航菜單（Header）、頁腳（Footer）、全局設定（FAB / 聯絡方式等）。
 *
 * 由布局層一次取用，三個只讀接口並行請求（useFetch 自帶同 key 去重與 SSR 傳輸）。
 * 後端尚未初始化對應模組時 data 為 null，由前台各自回退到內建預設。
 *
 * 用法（布局 / 元件 setup）：
 *   const { global, menu, footer, pending } = useCmsChrome()
 */

import type { ResolvedGlobal } from '~~/server/repositories/global'
import type { ResolvedMenu } from '~~/server/repositories/nav'
import type { ResolvedFooter } from '~~/server/repositories/footer'

/** 公開接口統一響應：{ data }（失敗為 { error }，故可能為 undefined） */
interface ApiEnvelope<T> {
  data?: T | null
}

export function useCmsChrome() {
  // 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))

  const globalState = useFetch<ApiEnvelope<ResolvedGlobal>>('/api/public/global', { key: 'cms-chrome-global', query })
  const menuState = useFetch<ApiEnvelope<ResolvedMenu>>('/api/public/menu', { key: 'cms-chrome-menu', query })
  const footerState = useFetch<ApiEnvelope<ResolvedFooter>>('/api/public/footer', { key: 'cms-chrome-footer', query })

  return {
    global: computed(() => globalState.data.value?.data ?? null),
    menu: computed(() => menuState.data.value?.data ?? null),
    footer: computed(() => footerState.data.value?.data ?? null),
    pending: computed(
      () => globalState.pending.value || menuState.pending.value || footerState.pending.value
    )
  }
}
