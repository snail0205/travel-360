/**
 * GET /media/<yyyy>/<mm>/<uuid>.<ext>
 * 上传素材的公开读取代理：从 storage 适配层（本地目录或 S3）取文件返回。
 * 路径形如 2026/12/xxxx.webp 的不可变资源，缓存一年；非法 key 一律 404，防目录穿越。
 *
 * 注意：旧站图片（/images/** 静态资源）不走这里，直接由 public 目录提供。
 */

import { createError, getRouterParam, setResponseHeaders } from 'h3'
import { getStorage } from '../../services/storage'

const KEY_RE = /^\d{4}\/\d{2}\/[a-zA-Z0-9-]+\.[a-z0-9]+$/

export default defineEventHandler(async (event) => {
  const key = getRouterParam(event, 'key', { decode: true }) || ''
  if (!KEY_RE.test(key)) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const obj = await getStorage().get(key)
  if (!obj) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  setResponseHeaders(event, {
    'Content-Type': obj.contentType,
    'Content-Length': String(obj.data.length),
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff'
  })
  return obj.data
})
