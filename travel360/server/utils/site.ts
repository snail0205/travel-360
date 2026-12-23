import type { H3Event } from 'h3'

/** 站點名稱（release.json 使用） */
export const SITE_NAME = 'travel360'
/** 站點版本（release.json 使用） */
export const SITE_VERSION = '1.0.0'
/** 站點發佈日期（release.json 使用） */
export const SITE_RELEASE_DATE = '2026-12-20'

/** Agent 技能（Skill）名稱 */
export const AGENT_SKILL_NAME = 'travel360'
/** Agent 技能檔案路徑 */
export const AGENT_SKILL_PATH = '/SKILL.md'

/**
 * 取得站點根網址（不含結尾斜線）。
 * 優先使用 runtimeConfig.public.siteUrl（NUXT_PUBLIC_SITE_URL），
 * 未配置時退回請求自身的 host。
 */
export function getSiteUrl(event?: H3Event): string {
  const configured = String(useRuntimeConfig(event).public.siteUrl ?? '').trim()
  if (configured) return configured.replace(/\/+$/, '')

  if (event) {
    const headers = event.node?.req?.headers
    const host = headers?.host
    if (host) {
      const proto = String(headers['x-forwarded-proto'] ?? '').split(',')[0]?.trim() || 'https'
      return `${proto}://${host}`
    }
  }

  return 'https://www.t360.com.hk/tourist-pc/home'
}
