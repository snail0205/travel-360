/**
 * 受控富文本清洗（方案 §6.5）。
 *
 * 法務條款（pages.template='legal'）的正文允許運營以富文本維護，寫入前一律經過
 * sanitize-html 白名單清洗：只保留標題 / 段落 / 列表 / 強調 / 連結等結構標籤，
 * 丟棄 script、style、iframe、事件屬性與一切不受信任的檔（含圖片 —— 圖片走專用欄位）。
 *
 * 清洗在「保存草稿」與「發佈」兩處都會執行（見 domains.ts 的 normalizeDraft，
 * 由 services/publish.ts 統一調用），因此庫裡的 draft / published 快照必定是乾淨的。
 */

import sanitizeHtml from 'sanitize-html'

const ALLOWED_TAGS = [
  'p', 'br', 'hr',
  'h2', 'h3', 'h4',
  'strong', 'b', 'em', 'i', 'u', 's',
  'ul', 'ol', 'li',
  'blockquote',
  'a',
  'table', 'thead', 'tbody', 'tr', 'th', 'td'
]

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel']
  },
  // 只允許安全協議；相對連結（/about-us）由 allowProtocolRelative + 無協議寫法放行
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: true,
  disallowedTagsMode: 'discard',
  // 站外連結一律加 noopener，並統一 rel
  transformTags: {
    a: (tagName, attribs) => {
      const href = attribs.href || ''
      const external = /^https?:\/\//i.test(href)
      return {
        tagName,
        attribs: external
          ? { ...attribs, target: '_blank', rel: 'noopener noreferrer' }
          : { ...attribs, rel: 'noopener' }
      }
    }
  }
}

/** 清洗一段富文本 HTML；非字串或空值返回空字串 */
export function sanitizeRichText(html: unknown): string {
  if (typeof html !== 'string') return ''
  const cleaned = sanitizeHtml(html, OPTIONS).trim()
  return cleaned
}

/** 清洗後是否為「空內容」（只剩空白或空標籤） */
export function isRichTextEmpty(html: unknown): boolean {
  if (typeof html !== 'string') return true
  const text = html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .trim()
  return text.length === 0
}
