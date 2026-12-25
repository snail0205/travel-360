/**
 * GET /api/public/branches
 *
 * 前台只讀接口：已發佈且啟用的分行清單（按 sort 排序，已生成 tel: 連結）。
 * 尚未初始化 / 未發佈時 data 為 null，由前台回退內建分行（app/data/branches.ts）。
 *
 * 快取：cache key 帶 cache_tags 版本號（branch），
 * 後台發佈 / 撤回任一分行時 branch 版本 +1 → 下一次請求命中新 key。
 * ?preview=1（僅登入管理員）改讀草稿並禁用快取與索引。
 */

import { readBranches } from '../../repositories/branch'
import { getCacheTagVersions } from '../../services/cache-tags'
import { fail, ok } from '../../utils/api'
import { isPreviewRequest, setPreviewHeaders } from '../../utils/preview'

export default defineCachedEventHandler(
  async (event) => {
    try {
      const preview = await isPreviewRequest(event)
      if (preview) setPreviewHeaders(event)
      return ok(await readBranches(preview))
    } catch (err) {
      return fail(event, err)
    }
  },
  {
    maxAge: 300,
    staleMaxAge: 600,
    shouldBypassCache: event => isPreviewRequest(event),
    getKey: async () => {
      const v = await getCacheTagVersions(['branch'])
      return `public_branches_${v.branch}`
    }
  }
)
