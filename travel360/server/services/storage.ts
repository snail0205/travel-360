/**
 * 媒体存储适配层：本地文件系统（开发/单机）与 S3 兼容对象存储（生产 COS/OSS）。
 *
 * 选择逻辑（配置在 .env）：
 * - S3_ENDPOINT、S3_BUCKET、S3_ACCESS_KEY、S3_SECRET_KEY 都有值 → 用 S3
 * - 否则 → 本地目录 MEDIA_LOCAL_DIR（默认 ./storage/media，已加入 .gitignore）
 *
 * 对外只暴露三个方法：put / get / delete，key 形如 `2026/12/<uuid>.webp`。
 * 说明：MinIO 官方镜像已从 Docker Hub 撤下，本地开发不再依赖 MinIO；
 * 生产环境推荐腾讯云 COS 或阿里云 OSS（都兼容 S3 协议，配 endpoint 即可）。
 */

import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

export interface StorageAdapter {
  put(key: string, data: Buffer, contentType: string): Promise<void>
  get(key: string): Promise<{ data: Buffer; contentType: string } | null>
  delete(key: string): Promise<void>
}

const MIME_BY_EXT: Record<string, string> = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  pdf: 'application/pdf'
}

export function mimeFromKey(key: string): string {
  const ext = key.toLowerCase().split('.').pop() || ''
  return MIME_BY_EXT[ext] ?? 'application/octet-stream'
}

/** 只允许 yyyy/mm/uuid.ext 形式的 key，防目录穿越 */
const KEY_RE = /^\d{4}\/\d{2}\/[a-zA-Z0-9-]+\.[a-z0-9]+$/

export function assertSafeKey(key: string): void {
  if (!KEY_RE.test(key)) {
    throw new Error(`非法的存储 key: ${key}`)
  }
}

// ---------------------------------------------------------------------------
// 本地文件系统适配器
// ---------------------------------------------------------------------------

function localRoot(): string {
  const dir = process.env.MEDIA_LOCAL_DIR || './storage/media'
  return path.resolve(process.cwd(), dir)
}

const localAdapter: StorageAdapter = {
  async put(key, data) {
    assertSafeKey(key)
    const file = path.join(localRoot(), key)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, data)
  },
  async get(key) {
    if (!KEY_RE.test(key)) return null
    try {
      const data = await readFile(path.join(localRoot(), key))
      return { data, contentType: mimeFromKey(key) }
    } catch {
      return null
    }
  },
  async delete(key) {
    if (!KEY_RE.test(key)) return
    try {
      await unlink(path.join(localRoot(), key))
    } catch {
      // 文件本来就不存在，忽略
    }
  }
}

// ---------------------------------------------------------------------------
// S3 兼容适配器
// ---------------------------------------------------------------------------

function s3Config() {
  const endpoint = process.env.S3_ENDPOINT
  const bucket = process.env.S3_BUCKET
  const accessKeyId = process.env.S3_ACCESS_KEY
  const secretAccessKey = process.env.S3_SECRET_KEY
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null
  return {
    endpoint,
    bucket,
    region: process.env.S3_REGION || 'ap-hongkong',
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true'
  }
}

type S3ClientCache = { client: S3Client; bucket: string }
let s3Cache: S3ClientCache | null = null

function getS3(): S3ClientCache | null {
  if (s3Cache) return s3Cache
  const cfg = s3Config()
  if (!cfg) return null
  const client = new S3Client({
    endpoint: cfg.endpoint,
    region: cfg.region,
    credentials: cfg.credentials,
    forcePathStyle: cfg.forcePathStyle
  })
  s3Cache = { client, bucket: cfg.bucket }
  return s3Cache
}

const s3Adapter: StorageAdapter = {
  async put(key, data, contentType) {
    assertSafeKey(key)
    const s3 = getS3()
    if (!s3) throw new Error('S3 未配置')
    await s3.client.send(
      new PutObjectCommand({ Bucket: s3.bucket, Key: key, Body: data, ContentType: contentType })
    )
  },
  async get(key) {
    const s3 = getS3()
    if (!s3 || !KEY_RE.test(key)) return null
    try {
      const res = await s3.client.send(new GetObjectCommand({ Bucket: s3.bucket, Key: key }))
      const bytes = await res.Body?.transformToByteArray()
      if (!bytes) return null
      return { data: Buffer.from(bytes), contentType: res.ContentType || mimeFromKey(key) }
    } catch {
      return null
    }
  },
  async delete(key) {
    const s3 = getS3()
    if (!s3 || !KEY_RE.test(key)) return
    try {
      await s3.client.send(new DeleteObjectCommand({ Bucket: s3.bucket, Key: key }))
    } catch {
      // 删除失败不阻断人工删除记录
    }
  }
}

// 进程内缓存适配器选择（环境变量在运行期不变）
let adapterCache: StorageAdapter | null = null

export function getStorage(): StorageAdapter {
  if (!adapterCache) adapterCache = s3Config() ? s3Adapter : localAdapter
  return adapterCache
}

/** 当前是否走 S3（用于后台显示存储位置 / 测试） */
export function storageDriver(): 's3' | 'local' {
  return s3Config() ? 's3' : 'local'
}
