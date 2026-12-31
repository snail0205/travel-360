// 結構化資料（JSON-LD）共用產生器：首頁、分類頁、詳情頁與麵包屑統一由此輸出。
// 只採用站內既有事實（品牌名、電話、社交帳號、旅行代理商牌照號碼），不臆造欄位。
// 所有函式皆為純函式，站點根網址由呼叫端以 runtimeConfig 的 siteUrl 傳入。

/** 站內相對路徑轉為絕對網址（Schema.org 要求絕對 URL） */
export function absoluteUrl(base: string, path: string): string {
  return new URL(path, base).toString()
}

const ORG_ID = '/#organization'
const SITE_ID = '/#website'

/**
 * 旅行社（TravelAgency）：首頁輸出，作為全站品牌實體。
 * licenceNo / logoPath 來自 CMS 全局設定 brand（未填時回退既有預設值）。
 */
export function travelAgencySchema(
  base: string,
  licenceNo = '354516',
  logoPath = '/images/travel-360-logo.webp'
) {
  const licence = licenceNo.trim() || '354516'
  const logo = absoluteUrl(base, logoPath.trim() || '/images/travel-360-logo.webp')
  return {
    '@type': 'TravelAgency',
    '@id': absoluteUrl(base, ORG_ID),
    name: '旅遊360',
    alternateName: '旅遊360 灃順集團',
    url: absoluteUrl(base, '/'),
    logo,
    image: logo,
    telephone: '+852-2127-7577',
    identifier: {
      '@type': 'PropertyValue',
      name: '旅行代理商牌照號碼',
      value: licence
    },
    areaServed: { '@type': 'Place', name: '香港' },
    sameAs: [
      'https://www.facebook.com/trave360',
      'https://www.youtube.com/@360Travel-e1q',
      'https://www.instagram.com/fusongroup360'
    ]
  }
}

/** 網站（WebSite）：首頁輸出，與品牌實體互相關聯 */
export function websiteSchema(base: string) {
  return {
    '@type': 'WebSite',
    '@id': absoluteUrl(base, SITE_ID),
    name: '旅遊360',
    alternateName: '旅遊360 灃順集團',
    url: absoluteUrl(base, '/'),
    inLanguage: 'zh-Hant',
    publisher: { '@id': absoluteUrl(base, ORG_ID) }
  }
}

export interface BreadcrumbLike {
  label?: string
  /** 目標路徑；非字串（如已解析的路由物件）或為空時，該層不輸出 item */
  to?: unknown
}

/** 麵包屑（BreadcrumbList）：與頁面上可見的 UBreadcrumb 一一對應 */
export function breadcrumbSchema(base: string, items: BreadcrumbLike[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label ?? '',
      ...(typeof item.to === 'string' ? { item: absoluteUrl(base, item.to) } : {})
    }))
  }
}

export interface TourListEntry {
  id: string
  title: string
}

/** 行程列表（ItemList）：分類頁輸出，對應頁面上實際顯示的行程卡片 */
export function tourItemListSchema(base: string, name: string, tours: TourListEntry[]) {
  return {
    '@type': 'ItemList',
    name,
    numberOfItems: tours.length,
    itemListElement: tours.map((tour, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: tour.title,
      url: absoluteUrl(base, `/tour/${tour.id}`)
    }))
  }
}

/** 將多個節點包成單一 JSON-LD script 內容（以 @graph 串接，可用 @id 互相引用） */
export function jsonLdGraph(nodes: Record<string, unknown>[]) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': nodes
  })
}
