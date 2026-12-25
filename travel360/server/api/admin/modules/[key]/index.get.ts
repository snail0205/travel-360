/**
 * GET /api/admin/modules/:key
 * 读取模块配置（global / nav / footer / home）的草稿与已发布快照。
 * 尚未初始化时 data 为 null（前端视为 version=0 的新模块）。
 */

import { getRouterParam } from 'h3'
import { isModuleKey } from '../../../../services/domains'
import { getModule } from '../../../../services/publish'
import { CmsError } from '../../../../services/errors'
import { ok, fail } from '../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    requirePermission(event, 'content.view')
    const key = getRouterParam(event, 'key') || ''
    if (!isModuleKey(key)) throw new CmsError(404, 'UNKNOWN_MODULE', '未知的模組')

    const row = await getModule(key)
    return ok(row)
  } catch (err) {
    return fail(event, err)
  }
})
