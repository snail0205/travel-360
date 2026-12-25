/**
 * 全局設定（module:global）前台讀取。
 *
 * 輸入是後台維護的整份文檔（見 app/pages/admin/decor/global.vue），輸出是前台可直接消費的
 * 已解析結構：需啟用的才輸出、按 sort 排序、圖片走 resolveAsset、聯絡方式在服務端生成
 * tel: / WhatsApp 連結（方案 §7.1）。
 */

import { readModuleDoc } from './module'
import { asArray, asNumber, asString, resolveAsset } from './resolve'

export interface ResolvedContact {
  id: string
  name: string
  type: string
  label: string
  number: string
  greeting: string
  icon: string | null
  href: string
  external: boolean
  sort: number
}

export interface ResolvedSocial {
  id: string
  name: string
  url: string
  icon: string
  sort: number
}

export interface ResolvedGlobal {
  brand: unknown
  contacts: ResolvedContact[]
  social: ResolvedSocial[]
  seoDefaults: unknown
  priceDisclaimer: string
  guideAuthor: unknown
}

/** 手機號 → 純數字（WhatsApp / tel: 用） */
function digitsOf(value: string): string {
  return value.replace(/\D/g, '')
}

function contactHref(type: string, number: string, greeting: string): string {
  const digits = digitsOf(number)
  if (type === 'whatsapp') {
    if (!digits) return ''
    return greeting ? `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}` : `https://wa.me/${digits}`
  }
  if (type === 'phone') return digits ? `tel:${digits}` : ''
  return number
}

function resolveContacts(doc: Record<string, unknown>): ResolvedContact[] {
  return asArray(doc.contacts)
    .filter(c => c.enabled !== false)
    .map(c => {
      const type = asString(c.type) || 'other'
      const number = asString(c.number)
      const greeting = asString(c.greeting)
      const icon = asString(c.icon)
      const href = contactHref(type, number, greeting)
      return {
        id: asString(c.id),
        name: asString(c.name),
        type,
        label: asString(c.label),
        number,
        greeting,
        icon: icon ? resolveAsset(icon) : null,
        href,
        external: /^https?:\/\//i.test(href),
        sort: asNumber(c.sort) ?? 0
      }
    })
    .sort((a, b) => a.sort - b.sort)
}

function resolveSocial(doc: Record<string, unknown>): ResolvedSocial[] {
  return asArray(doc.social)
    // 停用的（例如舊站 WeChat 只有 '#'）不輸出，避免出現佔位連結
    .filter(s => s.enabled !== false && !!asString(s.url))
    .map(s => ({
      id: asString(s.id),
      name: asString(s.name),
      url: asString(s.url),
      icon: resolveAsset(asString(s.icon)),
      sort: asNumber(s.sort) ?? 0
    }))
    .sort((a, b) => a.sort - b.sort)
}

export async function readGlobal(useDraft = false): Promise<ResolvedGlobal | null> {
  const doc = await readModuleDoc('global', useDraft)
  if (!doc) return null

  return {
    brand: doc.brand ?? null,
    contacts: resolveContacts(doc),
    social: resolveSocial(doc),
    seoDefaults: doc.seoDefaults ?? null,
    priceDisclaimer: asString(doc.priceDisclaimer),
    guideAuthor: doc.guideAuthor ?? null
  }
}
