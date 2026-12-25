/**
 * 導航菜單（module:nav）前台讀取。
 *
 * 兩級結構：頂層項可掛子項。連結 { type, target } 在倉儲層解析成已發佈路徑，
 * 解析不到（未發佈 / 已封存 / 已下架）的項與子項一律丟棄（方案 §7.1）。
 */

import { readModuleDoc } from './module'
import { asArray, asString, loadLinkIndex, resolveLink } from './resolve'

export interface ResolvedNavChild {
  id: string
  label: string
  to: string
}

export interface ResolvedNavItem extends ResolvedNavChild {
  children: ResolvedNavChild[]
}

export interface ResolvedMenu {
  items: ResolvedNavItem[]
}

export async function readMenu(useDraft = false): Promise<ResolvedMenu | null> {
  const doc = await readModuleDoc('nav', useDraft)
  if (!doc) return null

  const index = await loadLinkIndex()
  const items: ResolvedNavItem[] = []

  for (const item of asArray(doc.items)) {
    if (item.enabled === false) continue
    const to = resolveLink(item.link, index)
    if (!to) continue

    const children: ResolvedNavChild[] = []
    for (const child of asArray(item.children)) {
      if (child.enabled === false) continue
      const childTo = resolveLink(child.link, index)
      if (!childTo) continue
      children.push({ id: asString(child.id), label: asString(child.label), to: childTo })
    }

    items.push({ id: asString(item.id), label: asString(item.label), to, children })
  }

  return { items }
}
