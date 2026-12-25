/**
 * CMS 业务错误：服务层抛出，接口层用 server/utils/api.ts 的 fail() 统一转成
 * `{ error: { code, message, fields? } }` + 对应 HTTP 状态码。
 *
 * code 是给前端判断用的机器可读值，message 直接展示给运营（繁体中文）。
 */

export interface CmsFieldIssue {
  level: 'error' | 'warning'
  field: string
  message: string
}

export class CmsError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public fields?: CmsFieldIssue[]
  ) {
    super(message)
    this.name = 'CmsError'
  }
}
