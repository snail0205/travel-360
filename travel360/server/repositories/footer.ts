/**
 * 頁腳（module:footer）前台讀取。
 *
 * 分組 → 連結兩級；連結解析與導航菜單共用同一套 { type, target } 規則。
 * 停用的分組、停用的連結、以及解析不到目標的連結一律不輸出；空分組整體丟棄。
 */

import { readModuleDoc } from './module'
import { asArray, asString, loadLinkIndex, resolveLink } from './resolve'

export interface ResolvedFooterLink {
  id: string
  label: string
  to: string
}

export interface ResolvedFooterGroup {
  id: string
  title: string
  links: ResolvedFooterLink[]
}

export interface ResolvedFooter {
  groups: ResolvedFooterGroup[]
}

export async function readFooter(useDraft = false): Promise<ResolvedFooter | null> {
  const doc = await readModuleDoc('footer', useDraft)
  if (!doc) return null

  const index = await loadLinkIndex()
  const groups: ResolvedFooterGroup[] = []

  for (const group of asArray(doc.groups)) {
    if (group.enabled === false) continue

    const links: ResolvedFooterLink[] = []
    for (const link of asArray(group.links)) {
      if (link.enabled === false) continue
      const to = resolveLink(link.link, index)
      if (!to) continue
      links.push({ id: asString(link.id), label: asString(link.label), to })
    }

    if (!links.length) continue
    groups.push({ id: asString(group.id), title: asString(group.title), links })
  }

  return { groups }
}
