/**
 * 可見性計算（方案 §8.3 步驟 ④ / §8.4）。
 *
 * is_visible = 可見性規則 + 分類映射 + 門戶完整度 + 狀態字典可見性：
 *   - 已下架（removed_at 非空）→ 不可見（由投影層另行處理）
 *   - 規則要求時：必須已映射網站分類、必須有完整門戶詳情
 *   - 狀態字典中標記 is_visible=false 的產品 / 銷售狀態 → 不可見
 *
 * 只算「是否進前台」，不改動任何來源值（方案 §8.3）。
 */

import type { ProductRecord, StatusDicts } from './validate'
import type { VisibilityRules } from './settings'

export function computeIsVisible(input: {
  product: ProductRecord
  categoryKey: string | null
  portalComplete: boolean
  rules: VisibilityRules
  dicts: StatusDicts
}): boolean {
  const { product, categoryKey, portalComplete, rules, dicts } = input

  if (rules.requireCategory && !categoryKey) return false
  if (rules.requirePortalComplete && !portalComplete) return false

  for (const [kind, code] of [
    ['product_status', product.productStatusCode],
    ['sale_status', product.saleStatusCode]
  ] as const) {
    if (!code) continue
    const entry = dicts.byKind[kind]?.get(code)
    if (entry && entry.isVisible === false) return false
  }

  return true
}
