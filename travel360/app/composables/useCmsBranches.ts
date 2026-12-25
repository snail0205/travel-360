/**
 * 前台分行資料：讀 /api/public/branches，未初始化 / 未發佈時回退內建分行。
 *
 * 用法（頁面 setup）：
 *   const { branches } = useCmsBranches()   // branches: ComputedRef<BranchItem[]>
 *
 * 回傳欄位與 /branches 卡片所需一致（code / name / image / imageAlt / address / phone / tel / flagship）。
 * 登入管理員帶 ?preview=1 時，後端改讀草稿並禁用快取。
 */

import type { ResolvedBranch } from '~~/server/repositories/branch'
import { branchTelHref } from '../../shared/cms/branches'
import { branches as fallbackBranches } from '~/data/branches'

export interface BranchItem {
  code: string
  name: string
  image: string
  imageAlt: string
  address: string
  phone: string
  /** 可直接用於 href 的 tel: 連結 */
  tel: string
  flagship: boolean
}

interface ApiEnvelope<T> {
  data?: T | null
}

export function useCmsBranches() {
  const route = useRoute()
  const query = computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))

  const state = useFetch<ApiEnvelope<ResolvedBranch[]>>('/api/public/branches', {
    key: 'cms-branches',
    query
  })

  const branches = computed<BranchItem[]>(() => {
    const data = state.data.value?.data
    if (Array.isArray(data) && data.length) {
      return data.map(branch => ({
        code: branch.code,
        name: branch.name,
        image: branch.image,
        imageAlt: branch.imageAlt,
        address: branch.address,
        phone: branch.phone,
        tel: branch.tel,
        flagship: branch.flagship
      }))
    }
    return fallbackBranches
      .filter(branch => branch.enabled !== false)
      .map(branch => ({
        code: branch.code,
        name: branch.name,
        image: branch.image,
        imageAlt: branch.imageAlt,
        address: branch.address,
        phone: branch.phone,
        tel: branchTelHref(branch),
        flagship: branch.flagship
      }))
  })

  return {
    branches,
    pending: computed(() => state.pending.value)
  }
}
