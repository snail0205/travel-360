/**
 * GET /api/admin/sync/sources
 * 同步來源清單 + 目前新鮮度（頂部卡片）+ 在架團數。
 * 任何登入角色皆可查看（sync.view）。
 */

import { countActiveTours } from '../../../../services/sync/projection'
import { readFreshness } from '../../../../services/sync/freshness'
import { listSyncSources } from '../../../../services/sync/settings'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'sync.view')
    const [items, freshness, activeTours] = await Promise.all([
      listSyncSources(),
      readFreshness(),
      countActiveTours()
    ])
    return ok({ items, freshness, activeTours })
  } catch (err) {
    return fail(event, err)
  }
})
