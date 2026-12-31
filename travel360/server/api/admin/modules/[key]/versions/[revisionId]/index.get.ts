/**
 * GET /api/admin/modules/:key/versions/:revisionId
 * 查看模組某個歷史版本的完整配置快照。
 */

import { getRouterParam } from 'h3'
import { isModuleKey } from '../../../../../../services/domains'
import { getRevision } from '../../../../../../services/publish'
import { CmsError } from '../../../../../../services/errors'
import { ok, fail } from '../../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const revisionId = Number(getRouterParam(event, 'revisionId'))
    if (!Number.isInteger(revisionId) || revisionId <= 0) {
      throw new CmsError(400, 'INVALID_REVISION', '版本編號不正確')
    }

    const row = await getRevision({ domain: 'module', entityId: key, revisionId })
    if (!row) throw new CmsError(404, 'REVISION_NOT_FOUND', '找不到該版本記錄')
    return ok(row)
  } catch (err) {
    return fail(event, err)
  }
})
