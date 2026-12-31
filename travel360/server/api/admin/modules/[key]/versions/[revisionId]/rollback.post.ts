/**
 * POST /api/admin/modules/:key/versions/:revisionId/rollback
 * 還原模組配置到指定歷史版本並立即發佈（走一次發佈前校驗）。
 */

import { getRouterParam } from 'h3'
import { isModuleKey } from '../../../../../../services/domains'
import { rollbackModule } from '../../../../../../services/publish'
import { CmsError } from '../../../../../../services/errors'
import { ok, fail } from '../../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.publish')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const revisionId = Number(getRouterParam(event, 'revisionId'))
    if (!Number.isInteger(revisionId) || revisionId <= 0) {
      throw new CmsError(400, 'INVALID_REVISION', '版本編號不正確')
    }

    const data = await rollbackModule({ key, revisionId, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
