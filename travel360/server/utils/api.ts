/**
 * 后台接口统一响应格式（对应 docs/CMS技术方案.md §10.1）：
 *   成功：{ data: ... }
 *   失败：{ error: { code, message, fields? } } + HTTP 状态码
 *
 * 用法（路由里）：
 *   try { ... return ok(result) } catch (err) { return fail(event, err) }
 * fail() 只处理 CmsError，其他异常原样抛给 Nitro（500）。
 */

import type { H3Event } from 'h3'
import { setResponseStatus } from 'h3'
import { CmsError } from '../services/errors'

export function ok<T>(data: T): { data: T } {
  return { data }
}

export function fail(event: H3Event, err: unknown) {
  if (err instanceof CmsError) {
    setResponseStatus(event, err.statusCode)
    return {
      error: {
        code: err.code,
        message: err.message,
        ...(err.fields ? { fields: err.fields } : {})
      }
    }
  }
  throw err
}

/** 把 query 里的字符串转成正整数，非法返回 undefined */
export function toPositiveInt(value: unknown): number | undefined {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : undefined
}
