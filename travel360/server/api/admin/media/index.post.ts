/**
 * POST /api/admin/media
 * multipart/form-data 上传单个文件：file（必填）、alt（可选）、title（可选）。
 * 服务端统一中转：大小限制 → 魔数校验 → sharp 解码 → 写入 storage → 登记 media。
 */

import { getHeader, readMultipartFormData } from 'h3'
import { MAX_UPLOAD_BYTES, uploadMedia } from '../../../services/media'
import { CmsError } from '../../../services/errors'
import { ok, fail } from '../../../utils/api'

export default defineEventHandler(async (event) => {
  try {
    const ctx = requirePermission(event, 'media.upload')

    // 先看 Content-Length 快速拒绝超大请求（multipart 有 boundary 开销，留 1MB 余量）
    const contentLength = Number(getHeader(event, 'content-length') || 0)
    if (contentLength > MAX_UPLOAD_BYTES + 1024 * 1024) {
      throw new CmsError(413, 'FILE_TOO_LARGE', '檔案超過 10MB 上限')
    }

    const parts = await readMultipartFormData(event)
    if (!parts || !parts.length) throw new CmsError(400, 'NO_FILE', '請選擇要上傳的檔案')

    const filePart = parts.find(p => p.name === 'file')
    if (!filePart || !filePart.data) throw new CmsError(400, 'NO_FILE', '缺少 file 欄位')

    const alt = parts.find(p => p.name === 'alt')?.data?.toString('utf8')
    const title = parts.find(p => p.name === 'title')?.data?.toString('utf8')

    const data = await uploadMedia({
      buffer: filePart.data,
      originalName: filePart.filename,
      alt,
      title,
      userId: ctx.user.id
    })
    return ok(data)
  } catch (err) {
    return fail(event, err)
  }
})
