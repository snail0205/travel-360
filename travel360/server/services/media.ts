/**
 * 素材库服务：上传校验、元数据、列表、编辑、引用检查、删除。
 *
 * 上传安全（对应 docs/CMS技术方案.md §5.3）：
 * - 先看大小（≤ 10MB）→ 再看文件头魔数（只认 JPG / PNG / WebP / PDF，SVG、压缩包、可执行文件一律拒绝）
 * - 图片必须能被 sharp 正常解码并拿到宽高（解码失败即拒）
 * - 存储 key 用 `{yyyy}/{mm}/{uuid}.{ext}`，不拼原文件名（避免路径穿越与中文文件名问题）
 * - 数据库只存元数据；文件本体走 storage 适配层（本地目录或 S3）
 *
 * 旧站图片（seed 登记的 source='legacy'）只登记不搬家，URL 直接是原 /images/... 路径，
 * 且不允许在后台删除（静态文件仍在仓库里，删记录反而会让引用它的旧内容裂图）。
 */

import { randomUUID } from 'node:crypto'
import { and, desc, eq, like, or, sql } from 'drizzle-orm'
import sharp from 'sharp'
import { getDb } from '../db/client'
import { media, mediaRefs } from '../db/schema'
import { CmsError } from './errors'
import { getStorage } from './storage'
import { writeAuditLog } from './audit'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export interface MediaDto {
  id: string
  originalName: string | null
  storageKey: string
  url: string
  mime: string | null
  size: number | null
  width: number | null
  height: number | null
  alt: string | null
  title: string | null
  isDecorative: boolean
  source: string
  status: string
  createdAt: Date
}

export function mediaUrl(storageKey: string): string {
  if (storageKey.startsWith('legacy:')) return storageKey.slice('legacy:'.length)
  return `/media/${storageKey}`
}

function toDto(row: typeof media.$inferSelect): MediaDto {
  return {
    id: row.id,
    originalName: row.originalName,
    storageKey: row.storageKey,
    url: mediaUrl(row.storageKey),
    mime: row.mime,
    size: row.size,
    width: row.width,
    height: row.height,
    alt: row.alt,
    title: row.title,
    isDecorative: row.isDecorative,
    source: row.source,
    status: row.status,
    createdAt: row.createdAt
  }
}

// ---------------------------------------------------------------------------
// 文件类型识别（魔数）
// ---------------------------------------------------------------------------

interface DetectedType {
  ext: 'jpg' | 'png' | 'webp' | 'pdf'
  mime: string
  kind: 'image' | 'pdf'
}

function detectType(buf: Buffer): DetectedType | null {
  if (buf.length < 12) return null
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg', kind: 'image' }
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png', kind: 'image' }
  }
  // WebP: RIFF....WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp', kind: 'image' }
  }
  // PDF: %PDF-
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: 'pdf', mime: 'application/pdf', kind: 'pdf' }
  }
  return null
}

// ---------------------------------------------------------------------------
// 上传
// ---------------------------------------------------------------------------

export async function uploadMedia(input: {
  buffer: Buffer
  originalName?: string
  alt?: string
  title?: string
  userId: string
}): Promise<MediaDto> {
  const { buffer } = input
  if (!buffer.length) throw new CmsError(400, 'EMPTY_FILE', '檔案是空的')
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new CmsError(413, 'FILE_TOO_LARGE', '檔案超過 10MB 上限')
  }

  const type = detectType(buffer)
  if (!type) {
    throw new CmsError(415, 'UNSUPPORTED_TYPE', '只支援 JPG、PNG、WebP 圖片或 PDF 檔案')
  }

  let width: number | null = null
  let height: number | null = null
  if (type.kind === 'image') {
    try {
      const meta = await sharp(buffer).metadata()
      if (!meta.width || !meta.height) throw new Error('no size')
      width = meta.width
      height = meta.height
    } catch {
      throw new CmsError(400, 'INVALID_IMAGE', '圖片檔案損壞或無法解碼')
    }
  }

  const id = randomUUID()
  const now = new Date()
  const yyyy = String(now.getUTCFullYear())
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0')
  const storageKey = `${yyyy}/${mm}/${id}.${type.ext}`

  await getStorage().put(storageKey, buffer, type.mime)

  const originalName = (input.originalName || '').trim().slice(0, 255) || null
  const alt = (input.alt || '').trim().slice(0, 255) || null
  const title = (input.title || '').trim().slice(0, 255) || null

  const db = getDb()
  await db.insert(media).values({
    id,
    originalName,
    storageKey,
    mime: type.mime,
    size: buffer.length,
    width,
    height,
    alt,
    title,
    isDecorative: false,
    source: 'upload',
    status: 'active',
    uploadedBy: input.userId,
    createdAt: now
  })

  const rows = await db.select().from(media).where(eq(media.id, id)).limit(1)
  await writeAuditLog({
    userId: input.userId,
    action: 'media.upload',
    domain: 'media',
    entityId: id,
    after: { originalName, storageKey, mime: type.mime, size: buffer.length }
  })
  return toDto(rows[0]!)
}

// ---------------------------------------------------------------------------
// 列表 / 详情 / 更新
// ---------------------------------------------------------------------------

export interface MediaListInput {
  q?: string
  source?: string
  status?: string
  page?: number
  pageSize?: number
}

export async function listMedia(input: MediaListInput) {
  const db = getDb()
  const conds: ReturnType<typeof eq>[] = []
  if (input.source) conds.push(eq(media.source, input.source))
  if (input.status) conds.push(eq(media.status, input.status))
  if (input.q) {
    const kw = `%${input.q.replace(/[\\%_]/g, '\\$&')}%`
    conds.push(or(like(media.originalName, kw), like(media.alt, kw), like(media.title, kw)) as ReturnType<typeof eq>)
  }
  const where = conds.length ? and(...conds) : undefined

  const page = Math.max(1, input.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 24))

  const rows = await db
    .select()
    .from(media)
    .where(where)
    .orderBy(desc(media.createdAt))
    .limit(pageSize)
    .offset((page - 1) * pageSize)
  const counted = await db.select({ n: sql<number>`count(*)` }).from(media).where(where)
  const total = Number(counted[0]?.n ?? 0)

  return { items: rows.map(toDto), total, page, pageSize }
}

export async function getMedia(id: string): Promise<MediaDto> {
  const rows = await getDb().select().from(media).where(eq(media.id, id)).limit(1)
  if (!rows[0]) throw new CmsError(404, 'NOT_FOUND', '素材不存在')
  return toDto(rows[0])
}

export async function updateMedia(
  id: string,
  input: { alt?: string | null; title?: string | null; isDecorative?: boolean },
  userId: string
): Promise<MediaDto> {
  const db = getDb()
  const rows = await db.select().from(media).where(eq(media.id, id)).limit(1)
  const row = rows[0]
  if (!row) throw new CmsError(404, 'NOT_FOUND', '素材不存在')

  const set: Partial<typeof media.$inferInsert> = {}
  if (input.alt !== undefined) set.alt = (input.alt ?? '').trim().slice(0, 255) || null
  if (input.title !== undefined) set.title = (input.title ?? '').trim().slice(0, 255) || null
  if (input.isDecorative !== undefined) set.isDecorative = input.isDecorative
  if (!Object.keys(set).length) return toDto(row)

  await db.update(media).set(set).where(eq(media.id, id))
  await writeAuditLog({
    userId,
    action: 'media.update',
    domain: 'media',
    entityId: id,
    after: set
  })
  return getMedia(id)
}

// ---------------------------------------------------------------------------
// 引用 / 删除
// ---------------------------------------------------------------------------

export async function getMediaUsage(id: string) {
  const rows = await getDb()
    .select({ domain: mediaRefs.domain, entityId: mediaRefs.entityId, field: mediaRefs.field })
    .from(mediaRefs)
    .where(eq(mediaRefs.mediaId, id))
  return rows
}

export async function deleteMedia(id: string, userId: string): Promise<{ id: string }> {
  const db = getDb()
  const rows = await db.select().from(media).where(eq(media.id, id)).limit(1)
  const row = rows[0]
  if (!row) throw new CmsError(404, 'NOT_FOUND', '素材不存在')

  if (row.source === 'legacy') {
    throw new CmsError(400, 'LEGACY_READONLY', '舊站圖片是靜態資源，不能在此刪除')
  }

  const usage = await getMediaUsage(id)
  if (usage.length) {
    throw new CmsError(409, 'MEDIA_IN_USE', `此素材仍被 ${usage.length} 處內容引用，請先解除引用再刪除`, usage.map((u, i) => ({
      level: 'error' as const,
      field: `${u.domain}.${u.field}`,
      message: `引用位置 ${i + 1}：${u.domain} / ${u.entityId}`
    })))
  }

  await getStorage().delete(row.storageKey)
  await db.delete(media).where(eq(media.id, id))
  await writeAuditLog({
    userId,
    action: 'media.delete',
    domain: 'media',
    entityId: id,
    before: { originalName: row.originalName, storageKey: row.storageKey }
  })
  return { id }
}
