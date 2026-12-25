/**
 * DELETE /api/admin/entities/:type/:id
 * 删除内容记录（硬删除，用于清理误建的草稿或已撤回内容）：清理媒体引用并失效缓存标签。
 * 删除属破坏性操作，要求 content.retract 权限（仅超管/運營管理員）。
 */

import { getRouterParam } from 'h3'
import { isEntityType } from '../../../../../services/domains'
import { deleteEntity } from '../../../../../services/publish'
import { CmsError } from '../../../../../services/errors'
import { ok, fail } from '../../../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'content.retract')
    const type = getRouterParam(event, 'type') || ''
    const id = getRouterParam(event, 'id') || ''
    if (!isEntityType(type)) throw new CmsError(404, 'UNKNOWN_TYPE', '未知的內容類型')

    const data = await deleteEntity({ type, id, userId: ctx.user.id })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
