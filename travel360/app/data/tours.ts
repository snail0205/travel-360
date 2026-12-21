// 模拟数据 - 旅游产品分类与列表

export interface Tour {
  id: string
  code: string
  title: string
  subtitle: string
  image: string
  duration: string
  category: string
  price: number
  originalPrice?: number
  tags: string[]
  highlight: string
  departure: string
  rating: number
  sold: number
}

export interface Category {
  id: string
  name: string
  icon: string
  desc: string
  color: string
  count: number
}


// 分类导航
export const categories: Category[] = [
  { id: 'china-long', name: '中國長線', icon: '🏔️', desc: '神州大地深度遊', color: '#1a6dd4', count: 128 },
  { id: 'guangdong', name: '廣東短線', icon: '🌆', desc: '鄰近地區輕鬆遊', color: '#27ae60', count: 86 },
  { id: 'asia', name: '精彩亞洲', icon: '🌏', desc: '鄰國風情體驗', color: '#f39c12', count: 156 },
  { id: 'long-haul', name: '精選長線', icon: '✈️', desc: '環球精選路線', color: '#9b59b6', count: 92 },
  { id: 'ticket', name: '景點門票', icon: '🎫', desc: '熱門景點優惠', color: '#e74c3c', count: 178 },
  { id: 'visa', name: '簽證服務', icon: '📋', desc: '各國簽證代辦', color: '#34495e', count: 45 }
]

// Banner 轮播
// 说明：banner 图片自带文案，无需再叠加文字。
// 尺寸：carousel-1/4/5 为 9211×2480（约 3.71:1），carousel-2/3 为 1278×399 / 1616×502（约 3.2:1）
export const banners = [
  { id: 1, image: '/images/carousel-1.webp', title: '祥情歲月 聲伴聖誕 · 阮兆祥聖誕嘉年華' },
  { id: 2, image: '/images/carousel-2.webp', title: '張家界純玩5天團' },
  { id: 3, image: '/images/carousel-3.webp', title: '旅遊360 瘋狂星期四 · 更多出血價產品' },
  { id: 4, image: '/images/carousel-4.webp', title: '旅遊360 精選旅遊優惠' },
  { id: 5, image: '/images/carousel-5.webp', title: '旅遊360 精選旅遊優惠' }
]

// ===== 中國短線（首頁產品列表模組） =====
// 城市篩選
export const shortCities = [
  '潮汕', '湛江', '深圳', '韶關', '茂名', '西藏', '肇慶', '汕尾', '河源', '陽江',
  '佛山', '東莞', '廣州', '揭陽', '惠州', '梅州', '珠海', '江門', '中山', '清遠', '雲浮'
]

// 产品卡片数据接口
export interface ShortTour {
  id: string
  imageUrl: string
  departureSchedule: string
  title: string
  tourCode: string
  days: number
  price: number
}

// 说明：封面图自带海报文字与价格，故不再叠加 HTML 文案。
// 8 张封面图规格一致（1600×1183 / 818×606，约 1.35:1）。
export const shortTours: ShortTour[] = [
  {
    id: 'CHY140',
    imageUrl: '/images/heyuan-1.webp',
    departureSchedule: '逢一三五六出發',
    title: '【浸溫泉】河源《葉園溫泉度假村》任浸美容潤膚弱鹼性溫泉 2天',
    tourCode: 'CHY140',
    days: 2,
    price: 299
  },
  {
    id: 'CJM093',
    imageUrl: '/images/jiangmen-1.webp',
    departureSchedule: '指定日期出發',
    title: '【浸溫泉】兩晚連住臺山《喜運來溫泉度假村》廣東第一泉造浪池 3天',
    tourCode: 'CJM093',
    days: 3,
    price: 459
  },
  {
    id: 'CHZ307',
    imageUrl: '/images/huizhou-1.webp',
    departureSchedule: '天天出發',
    title: '【浸溫泉】羅浮山五星《嘉寶田森林溫泉度假酒店》藏身羅浮山天然氧吧 任浸五十多個主題養生溫泉 遠離市區喧囂 慢活...',
    tourCode: 'CHZ307',
    days: 2,
    price: 299
  },
  {
    id: 'CHZ297',
    imageUrl: '/images/huizhou-2.webp',
    departureSchedule: '隔日出發',
    title: '【浸溫泉】從化《東方聖托裏尼》惠州《福棧溫泉度假酒店》(獨立露台泡池房) 任浸珍稀溫泉 3天',
    tourCode: 'CHZ297',
    days: 3,
    price: 699
  },
  {
    id: 'CHZ296',
    imageUrl: '/images/huizhou-3.webp',
    departureSchedule: '天天出發',
    title: '【浸溫泉】惠州《福棧溫泉度假酒店》(獨立露台泡池房)【韓式海鮮烤肉自助】2天',
    tourCode: 'CHZ296',
    days: 2,
    price: 299
  },
  {
    id: 'CDG190',
    imageUrl: '/images/dongguan-1.webp',
    departureSchedule: '天天出發',
    title: '【賞風景】東莞稻田美景 黃旗山森林公園【嶺南養生土茯苓煲老龜】2天',
    tourCode: 'CDG190',
    days: 2,
    price: 99
  },
  {
    id: 'CQY179P',
    imageUrl: '/images/qingyuan-1.webp',
    departureSchedule: '隔日出發',
    title: '【浸溫泉】兩晚連住清遠《聚龍灣天然溫泉度假村》新裝修客房 任浸稀有元素溫泉 3天',
    tourCode: 'CQY179P',
    days: 3,
    price: 499
  },
  {
    id: 'CJM041',
    imageUrl: '/images/jiangmen-2.webp',
    departureSchedule: '天天出發 (節假日除外)',
    title: '【賞風景】江門《智選假日酒店》賞紫花風鈴花海 2天',
    tourCode: 'CJM041',
    days: 2,
    price: 299
  }
]

// ===== 中國長線（复用同一产品列表样式） =====
// 城市篩選
export const longCities = [
  '西藏', '雲南', '貴州', '四川', '浙江', '安徽', '江西', '江蘇', '新疆', '陝西', '寧夏', '福建', '海南', '內蒙古', '長江三峽', '東北三省', '廣西', '北京', '上海',
  '重慶', '河北'
]

// 说明：封面图同样自带海报文字与价格，不再叠加 HTML 文案。
// LHB066 与 LHB066KK 共用 changjiang-1.webp。
export const longTours: ShortTour[] = [
  {
    id: 'LGX100',
    imageUrl: '/images/guangxi-1.webp',
    departureSchedule: '逢週一、週四出發',
    title: '廣西美景桂林第一高峰【堯山景區】歌舞表演【山水間】陽朔山水畫廊【竹筏遊船】溶洞風光【元寶岩】高鐵4天之旅',
    tourCode: 'LGX100',
    days: 4,
    price: 699
  },
  {
    id: 'LHB066',
    imageUrl: '/images/changjiang-1.webp',
    departureSchedule: '12月24日出發',
    title: '獨家專船【聖誕晚會】五星豪華遊輪《星際領航號》180°江景露台房 3省聯遊 長江三峽 紅楓美景 高鐵純玩6天之旅',
    tourCode: 'LHB066',
    days: 6,
    price: 4999
  },
  {
    id: 'LXJ073',
    imageUrl: '/images/xinjiang-1.webp',
    departureSchedule: '逢週四、日出發',
    title: '銀裝新疆 冬日賞雪景【賽里木湖】藍冰奇觀 那拉提河谷草原 天鵝泉濕地公園 喀贊其民族風情 野馬古生態園 獨山子峽谷...',
    tourCode: 'LXJ073',
    days: 8,
    price: 3599
  },
  {
    id: 'LHB066KK',
    imageUrl: '/images/changjiang-1.webp',
    departureSchedule: '12月24日出發',
    title: '獨家專船【聖誕晚會】五星豪華遊輪《星際領航號》180°江景露台房 3省聯遊 長江三峽 紅楓美景 高鐵純玩6天之旅',
    tourCode: 'LHB066KK',
    days: 6,
    price: 5599
  },
  {
    id: 'LHD111',
    imageUrl: '/images/huadong-1.webp',
    departureSchedule: '12月26日出發',
    title: '江南賞梅勝地【光福香雪海】【無錫梅園】杭州西湖【紹興】魯迅故居 南潯古鎮 寧波 舟山 直航6天',
    tourCode: 'LHD111',
    days: 6,
    price: 1699
  },
  {
    id: 'LCQ013HK',
    imageUrl: '/images/chongqing-1.webp',
    departureSchedule: '逢週一、週四出發',
    title: '重慶 武陵山大峽谷 網紅打卡【李子壩穿樓輕軌】【重慶動物園·熊貓館】洪崖洞 磁器口 絕美夜景【雲端之眼】高鐵純玩5天',
    tourCode: 'LCQ013HK',
    days: 5,
    price: 3899
  },
  {
    id: 'LLGX006',
    imageUrl: '/images/guangxi-2.webp',
    departureSchedule: '27年1-3月 逢週六',
    title: '【廣西】冬去春來百花賞 遊融水雙龍溝 浪漫櫻花山間相伴 直航4天',
    tourCode: 'LLGX006',
    days: 4,
    price: 1399
  },
  {
    id: 'LLGX009',
    imageUrl: '/images/guangxi-3.webp',
    departureSchedule: '27年1-3月 逢週四、六出發',
    title: '【廣西】壹里桂林 粉色浪漫櫻花·落櫻紛飛 高鐵4天',
    tourCode: 'LLGX009',
    days: 4,
    price: 599
  }
]

// ===== 亞洲系列（复用同一产品列表样式） =====
// 城市篩選
export const asiaCities = [
  '老撾', '馬來西亞', '尼泊爾', '泰國', '新加坡', '越南', '印尼', '塞班', '台灣',
  '韓國', '日本', '烏茲別克斯坦', '哈薩克斯坦'
]

// 说明：封面图同样自带海报文字与价格，不再叠加 HTML 文案。
export const asiaTours: ShortTour[] = [
  {
    id: 'AAYN003',
    imageUrl: '/images/vietnam-1.webp',
    departureSchedule: '1-3月逢週三、五、日出發',
    title: '越南美下龍灣 高鐵超值6天',
    tourCode: 'AAYN003',
    days: 6,
    price: 1399
  },
  {
    id: 'AYN018',
    imageUrl: '/images/vietnam-2.webp',
    departureSchedule: '逢週一、周四出發',
    title: '越南 河內 下龍灣風光 5天',
    tourCode: 'AYN018',
    days: 5,
    price: 2399
  },
  {
    id: 'AYN019',
    imageUrl: '/images/vietnam-3.webp',
    departureSchedule: '12月1、6、11、16、21、26、31日 2027年1月5、10、15、20日',
    title: '越南芽莊 陽光與海灘 泥漿浴 悠閒寫意 度假6天',
    tourCode: 'AYN019',
    days: 6,
    price: 1999
  },
  {
    id: 'ARB005',
    imageUrl: '/images/japan-1.webp',
    departureSchedule: '2026年12月8/13/15日 2027年1月17/19/24/26日',
    title: '日本 大阪 京都 金澤 松本 直航6天',
    tourCode: 'ARB005',
    days: 6,
    price: 5999
  },
  {
    id: 'LYN914',
    imageUrl: '/images/vietnam-4.webp',
    departureSchedule: '逢週二出發',
    title: '越南 河內 芒街 下龍灣 領略北越風光 品越式地道美食 高鐵純玩5天之旅',
    tourCode: 'LYN914',
    days: 5,
    price: 1499
  },
  {
    id: 'AYN020S',
    imageUrl: '/images/vietnam-5.webp',
    departureSchedule: '1月6、10、14、20、24、28日 2月19、23、28日 3月3、6、10、13、17、20日',
    title: '越南 富國島 跨海纜車 香島樂園 直航5天之旅',
    tourCode: 'AYN020S',
    days: 5,
    price: 1399
  },
  {
    id: 'LKTM002',
    imageUrl: '/images/nepal-1.webp',
    departureSchedule: '逢周六出發',
    title: '深度尼泊爾 加德滿都 奇特旺 博卡拉 納加闊特 廣州直航三飛9天',
    tourCode: 'LKTM002',
    days: 9,
    price: 5999
  },
  {
    id: 'AHG014',
    imageUrl: '/images/korean-1.webp',
    departureSchedule: '逢周二、日出發',
    title: '韓國 江陵 春川 首爾 歎美食 直航5天',
    tourCode: 'AHG014',
    days: 5,
    price: 1999
  }
]

// ===== 分類頁：首頁三個產品列表合成的產品目錄 =====
export type CatalogCategory = 'guangdong' | 'china-long' | 'asia'

/** 活動 / 公益進度（用於分類頁變體卡片） */
export interface CampaignInfo {
  /** 目標金額 */
  target: number
  /** 已籌集金額 */
  raised: number
  /** 說明文字 */
  note: string
}

export interface CatalogTour extends ShortTour {
  category: CatalogCategory
  categoryName: string
  destination: string
  rating: number
  /** 可賺取積分（由團費換算） */
  points: number
  services: string[]
  campaign?: CampaignInfo
}

const DESTINATION_RULES: [keyword: string, destination: string][] = [
  ['河源', '河源'],
  ['臺山', '江門'],
  ['江門', '江門'],
  ['羅浮山', '惠州'],
  ['惠州', '惠州'],
  ['東莞', '東莞'],
  ['清遠', '清遠'],
  ['桂林', '廣西'],
  ['廣西', '廣西'],
  ['長江三峽', '長江三峽'],
  ['新疆', '新疆'],
  ['江南', '江南'],
  ['重慶', '重慶'],
  ['越南', '越南'],
  ['日本', '日本'],
  ['尼泊爾', '尼泊爾'],
  ['韓國', '韓國']
]

function resolveDestination(title: string, fallback: string): string {
  return DESTINATION_RULES.find(([keyword]) => title.includes(keyword))?.[1] ?? fallback
}

function deriveServices(title: string): string[] {
  const services: string[] = []
  if (title.includes('溫泉')) services.push('溫泉')
  if (title.includes('純玩')) services.push('純玩')
  if (/美食|宴|自助|乳鴿|脆肉鯇/.test(title)) services.push('美食')
  if (title.includes('高鐵')) services.push('高鐵')
  if (title.includes('直航')) services.push('直航')
  if (/五星|豪華/.test(title)) services.push('五星酒店')
  if (/賞|美景|風光|花海|櫻花|山水|雪景/.test(title)) services.push('自然風光')
  return services
}

const catalogSources: { list: ShortTour[]; category: CatalogCategory; categoryName: string }[] = [
  { list: shortTours, category: 'guangdong', categoryName: '廣東短線' },
  { list: longTours, category: 'china-long', categoryName: '中國長線' },
  { list: asiaTours, category: 'asia', categoryName: '亞洲系列' }
]

export const catalogTours: CatalogTour[] = catalogSources.flatMap(source =>
  source.list.map((tour, index) => ({
    ...tour,
    category: source.category,
    categoryName: source.categoryName,
    destination: resolveDestination(tour.title, source.categoryName),
    rating: Number((4.6 + ((tour.id.charCodeAt(0) + index) % 4) * 0.1).toFixed(1)),
    points: Math.round(tour.price / 10),
    services: deriveServices(tour.title),
    // 變體卡片示範：江門 3 天團以公益進度呈現
    campaign: tour.id === 'CJM093'
      ? { target: 45000, raised: 10350, note: '每張套票 15% 收益撥捐山區助學計劃' }
      : undefined
  }))
)

// ===== 高鐵系列（/high-speed-rail 分類頁） =====
// 說明：旅行社不設自由行與郵輪，官網導航改以「廣東短線」與「高鐵」為主；
// 高鐵系列頁的產品直接由產品目錄篩出含「高鐵」標籤的線路，避免維護兩份資料。
export interface RailTour extends CatalogTour {
  /** 出發狀態：已成團 / 快將成團 / 尚餘少量 */
  status: string
  /** 卡片顯示的最近出發日期 */
  nextDeparture: string
  /** 封面左上角標籤 */
  badge: string
}

const RAIL_META: Record<string, { status: string; nextDeparture: string; badge: string }> = {
  LGX100: { status: '已成團', nextDeparture: '08/01/2027', badge: '高鐵團' },
  LHB066: { status: '已成團', nextDeparture: '24/12/2026', badge: '聖誕專船' },
  LHB066KK: { status: '快將成團', nextDeparture: '24/12/2026', badge: '聖誕專船' },
  LCQ013HK: { status: '已成團', nextDeparture: '05/01/2027', badge: '純玩高鐵' },
  LLGX009: { status: '快將成團', nextDeparture: '14/01/2027', badge: '賞櫻高鐵' },
  AAYN003: { status: '尚餘少量', nextDeparture: '13/01/2027', badge: '跨省高鐵' },
  LYN914: { status: '已成團', nextDeparture: '19/01/2027', badge: '北越高鐵' }
}

export const railTours: RailTour[] = catalogTours
  .filter(tour => tour.services.includes('高鐵'))
  .map(tour => ({
    ...tour,
    status: RAIL_META[tour.id]?.status ?? '快將成團',
    nextDeparture: RAIL_META[tour.id]?.nextDeparture ?? '天天出發',
    badge: RAIL_META[tour.id]?.badge ?? '高鐵團'
  }))

// 高鐵系列推廣輪播：圖片為臨時佔位圖，待換成正式宣傳海報後即可直接替換 imageUrl
export const railPromos = [
  { id: 1, image: '/images/rail-promo-1.webp', title: '桂林灕江山水高鐵之旅' },
  { id: 2, image: '/images/rail-promo-2.webp', title: '貴州黃果樹瀑布與苗寨梯田' },
  { id: 3, image: '/images/rail-promo-3.webp', title: '高鐵商務座舒適跨省體驗' },
  { id: 4, image: '/images/rail-promo-4.webp', title: '長江三峽紅楓高鐵純玩6天' },
  { id: 5, image: '/images/rail-promo-5.webp', title: '重慶山城夜景與穿樓輕軌' },
  { id: 6, image: '/images/rail-promo-6.webp', title: '越南下龍灣跨省高鐵6天' }
]

// ===== 出行全攻略 =====
// 攻略正文采用「图 + 文」混排的博客结构：章节 -> 段落 / 列表 / 图片 / 表格 / 资料来源
export type GuideBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'img'; url: string; caption: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'source'; text: string }

export interface GuideSection {
  heading: string
  blocks: GuideBlock[]
}

export interface GuideFaq {
  q: string
  a: string
}

export interface Guide {
  id: string
  imageUrl: string
  title: string
  summary: string
  tags: string[]
  publishedAt: string
  lead: string[]
  sections: GuideSection[]
  faqs: GuideFaq[]
  /** 文中提到的关联产品，用于侧栏推荐与「行程规划」区块 */
  relatedTourIds?: string[]
  /** 攻略自带的行程规划 */
  spots?: string[]
  itinerary?: { day: number; text: string }[]
}

// 攻略作者（全局共用一个编辑部账号）
export const guideAuthor = {
  name: 'Benjamincanac',
  bio: '香港資深旅遊達人，鍾意旅遊，同大家分享實用出行攻略。',
  since: '2024-05-27',
  posts: 1085
}

// 说明：章节内配图暂用在线生成的示意图，后续换成 public/images/guide-*.webp 即可。
export const guides: Guide[] = [
  {
    id: 'beijing',
    imageUrl: '/images/beijing.webp',
    title: '北京5天團攻略',
    summary: '北京5天團完整攻略：首鋼園冬奧大跳台打卡位、三高爐與冬奧場館群，配故宮、頤和園、天壇、居庸關世遺五景與什剎海衚衕四合院；附大跳台與故宮預約規則、週一閉館提醒、親子同行要點與自由行對照。',
    tags: ['北京5天團', '首鋼園', '冬奧大跳台', '北京衚衕', '四合院', '故宮預約', '北京世遺'],
    publishedAt: '2026-12-17',
    lead: [
      '如果你已去過北京幾次，故宮紅牆、長城城磚都走過了，下一次還有甚麼新理由？答案在石景山。首鋼園把煉鋼高爐與冬奧滑雪大跳台留在同一個園區，配上什剎海與煙袋斜街衚衕群，剛好組成一條冬奧地標＋世界遺產的雙主題路線。',
      '以下按北京5天團的編排，逐段說明首鋼園打卡位、三高爐與冬奧場館群、衚衕四合院走法，以及故宮實名預約、週一閉館、世遺景區淡旺季開放時間、親子同行節奏與自由行對照要點。'
    ],
    sections: [
      {
        heading: '1、首鋼園滑雪大跳台：北京冬奧打卡新地標',
        blocks: [
          { type: 'p', text: '首鋼園位於石景山區石景山路68號，官方簡介載園區佔地8.63平方公里，坐落長安街西軸線與永定河綠色生態走廊交匯處；鋼鐵生產於2010年底完成搬遷，經十餘年改造，形成山、水、冬奧與工業遺存結合的景觀體系。' },
          { type: 'p', text: '首鋼滑雪大跳台是園區最集中的打卡點。官方介紹指，它是世界首例永久保留並投入長期使用的滑雪大跳台場館，亦是2022年北京冬奧會北京市區唯一的雪上項目競賽場地；總建築面積48,243平方米，賽道總長約160米、最高點60米，結束區設4,000個固定坐席。場館打破冬奧臨時場館賽後拆除的模式，冬季承辦國際雪聯世界盃等賽事，夏季轉為極限運動與戶外演出場地。' },
          {
            type: 'img',
            url: '/images/shougang-1.webp',
            caption: '首鋼園一帶的高爐與冬奧園區景觀'
          },
          { type: 'p', text: '參觀動線以斜行電梯為核心：入場後乘電梯上至出發區平台，可以運動員視角俯瞰賽道與園區全景，現場另有解說人員講述首鋼故事、冬奧故事與場館文化。' },
          { type: 'p', text: '預約方面，據2023年3月媒體報道，大跳台自2023年3月19日起恢復對外參觀，參觀者須經「AI尚首鋼園」小程序分時段預約，名額與時段以當日公佈為準；2026年的參觀安排是否維持預約制，須以官方公告為準，親子團與旺季出行宜提早核實。' },
          { type: 'p', text: '大跳台本體另有極限體驗項目。據京報網2025年5月26日報道，2025年5月25日至6月30日，利用大跳台本體空間打造的「頑酷心跳塔」開啟試運營，設7個極限與探險小項，包括懸於33米高空的心跳咖啡平台、21米速降、小蹦極、攀巖、跳台矩陣、斜坡攀網與極速大滑道；試運營期間日常開放10:00至19:00。該試運營期已於2025年6月30日屆滿，2026年是否常態開放、開放時段與參與方式，須以首鋼園或首鋼體育官方公告為準，本文不視為現時可即場參加的項目。' },
          { type: 'source', text: '首鋼園官網、京報網' }
        ]
      },
      {
        heading: '2、首鋼園工業遺存：三高爐與冬奧場館群',
        blocks: [
          { type: 'p', text: '三高爐是園區地標。官方資料指它始建於1958年、1959年5月投產，高約107米，服役至2010年停產，被稱為「功勳高爐」；改造採封存舊、拆除餘、織補新的手法，保留高爐本體與熱風爐等核心構築物，爐內9.7米平台改作秀場與展覽發布廳，是官方表述中全球首個由煉鐵高爐改造為民用建築的案例。' },
          { type: 'p', text: '同一片廠區內，是一組由工業廠房改造的冬奧場館：冰球館支持冰、籃、乒場地快速轉換，固定坐席2,068個；花滑館冰面65米乘37米；電競中心由原精煤車間與冬奧短道速滑訓練場館改造。三者與大跳台、三高爐連成一條冬奧加工業遺存的步行動線，半日內可走完主要外觀與公共區域。' },
          { type: 'p', text: '園區已由工業區轉為城市微度假目的地。官方數據顯示，2025年園區舉辦各類會展活動超過240場，入園客流達1,438萬人次。會展與賽事同時運作，也解釋了為何部分場館會因檔期封閉，行前須再核對開放區域。' },
          { type: 'source', text: '首鋼園官網' }
        ]
      },
      {
        heading: '3、衚衕四合院：什剎海、煙袋斜街與老城肌理',
        blocks: [
          { type: 'p', text: '如果首鋼園代表北京的未來，什剎海一帶就是它的過去。首都之窗資料載，什剎海周邊自元代起即為大都城繁華商業區，當時是漕運終點，被稱為「北京古海港」，沿岸酒樓歌台、商肆作坊林立；今日仍是漫步水邊、遠觀小島、垂柳拂岸的休閒地，周邊衚衕裡的王府與故居帶來濃厚的京味兒，也可沿三海騎行一圈。' },
          { type: 'p', text: '北京旅遊網景區資料補充，什剎海由前海、後海、西海三海水道相通組成，水域面積33.6萬平方米，是北京內城唯一具有開闊水面的開放型景區，亦是老城風貌保存最完整的歷史街區，全天開放。' },
          {
            type: 'img',
            url: '/images/shichahai.webp',
            caption: '什剎海沿岸的衚衕與水系景觀'
          },
          { type: 'p', text: '從銀錠橋往北拐就是煙袋斜街。京報網2026年11月報道引北京史地研究者說法：此街曾名打魚廳斜街，打魚廳是元、明時期管理海子捕魚的機構；煙袋之名有兩說，一說是街道細長似煙袋杆、東頭入口像煙袋嘴、西頭折向南通往銀錠橋處像煙袋鍋，另一說是清代此地多煙袋鋪。一條短斜街，把水系、商業與百姓生活串在一起。' },
          { type: 'p', text: '衚衕四合院是這段路線的體驗核心。旅行團常安排四合院家訪，讓團友在院內看門樓、影壁與院落格局，聽老北京生活細節；自行安排的話，什剎海一帶亦有以三輪車衚衕遊、恭王府連衚衕四合院為主題的半日路線，步行與乘車比例可按體力調整。' },
          { type: 'source', text: '首都之窗、北京旅遊網、京報網' }
        ]
      },
      {
        heading: '4、故宮博物院：實名預約與週一閉館要記住',
        blocks: [
          { type: 'p', text: '故宮是北京世遺行程的重心，也是規則最嚴的一點。故宮博物院官網導覽明載，除法定節假日外，故宮博物院全年實行週一全天閉館；旺季（4月1日至10月31日）開放入館8:30、停止入館16:00、閉館17:00；淡季（11月1日至次年3月31日）開放入館8:30、停止入館15:30、閉館16:30。' },
          { type: 'p', text: '參觀實行實名制預約及檢票：內地觀眾用身份證，非內地觀眾可用港澳居民來往內地通行證、台灣居民來往大陸通行證、港澳台居民居住證、外國人永久居留身份證或護照；不設現場當日名額，名額於參觀前7日20:00起開放，僅限參觀當日有效，同一證件在每個參觀日僅能預約一次。午門是唯一參觀入口，路線自南向北單向，可由神武門或東華門離開。' },
          { type: 'p', text: '國家文物局資料載，明清皇宮（北京故宮、瀋陽故宮）於1987年列入世界遺產名錄，2004年擴展瀋陽故宮；北京故宮是中國古代宮城發展史上的最高典範，也是世界上現存規模最大、保存最完整的古代宮殿建築群。對多次到訪的港人而言，故宮的變化多在專題展覽與珍寶館、鐘錶館的陳列，而非建築本身。' },
          { type: 'source', text: '故宮博物院官網、國家文物局' }
        ]
      },
      {
        heading: '5、頤和園、天壇公園與居庸關長城：世遺開放時間對照',
        blocks: [
          { type: 'p', text: '世遺景點的開放時間按季節分兩套，出發前最好把表格對一次。以下為各景區官網與北京旅遊網景區資料所示口徑，出行前仍須以官方最新公告核對。' },
          {
            type: 'table',
            headers: ['景點', '旺季（4月1日至10月31日）', '淡季（11月1日至3月31日）', '休園與休館安排'],
            rows: [
              ['頤和園', '公園06:00至20:00（19:00停止入園）；園中園08:00至18:00', '公園06:30至19:00（18:00停止入園）；園中園08:30至17:00', '園中園及養雲軒、霽清軒等院落逢週一閉園（重點節假日除外）'],
              ['天壇公園', '公園6:00開園、22:00閉園；景點8:00開園、17:30停止入園、18:00閉園', '公園6:30開園、22:00閉園；景點8:00開園、16:30停止入園、17:00閉園', '公園與景點時段不同，宜先看清景點最後入場時間'],
              ['居庸關長城', '3月16日至10月7日：1號水庫及3號北關入口6:30至18:00（17:30停止檢票入園）；2號南關及4號入口8:30至17:00', '10月8日至次年3月15日：8:30至17:00（16:30停止檢票入園）', '按上述季節分段安排']
            ]
          },
          { type: 'p', text: '頤和園1998年列入世界遺產名錄，面積約300.8公頃，是中國現存最完整的皇家園林。最易忽略的是園中園：佛香閣、德和園與蘇州街逢週一閉園，若只安排半日，宜把長廊、昆明湖沿岸與萬壽山前山放在同一段走完。' },
          {
            type: 'img',
            url: '/images/yiheyuan.webp',
            caption: '頤和園昆明湖與萬壽山一帶的園林景觀'
          },
          { type: 'p', text: '天壇1998年列入世界遺產名錄，始建於明永樂十八年（1420年），原佔地273公頃、現管理面積201公頃；祈年殿、圜丘與迴音壁都在景點範圍內，公園與景點開放時段不同，入園後宜先看清景點最後入場時間。' },
          {
            type: 'img',
            url: '/images/temple-of-heaven.webp',
            caption: '天壇祈年殿與壇域，明清皇家祭天建築群'
          },
          { type: 'p', text: '居庸關長城全長4,142米，古稱天下第一雄關，居庸疊翠自金代列入燕京八景之首；長城整體於1987年列入世界遺產名錄。關城坡度較陡，長者與小童宜由南關入口起步，按體力決定登城段落。' },
          { type: 'p', text: '同屬明清皇家陵寢的明十三陵在昌平區天壽山南麓，2003年列入世界遺產名錄，定陵為萬曆帝陵寢，是北京5天線路中與居庸關同日編排的世遺點。' },
          {
            type: 'img',
            url: '/images/ming-thirteen.webp',
            caption: '明十三陵陵區，明代皇帝陵寢建築群與神路環境'
          },
          { type: 'source', text: '頤和園官網、天壇公園官網、北京旅遊網、國家文物局' }
        ]
      },
      {
        heading: '6、親子同行：首鋼園與衚衕的節奏安排',
        blocks: [
          { type: 'p', text: '首鋼園對小朋友的吸引力，一半在巨型高爐與跳台的視覺衝擊，一半在室內玩樂。園區設有奈爾寶科技館（北京首鋼園店），以單次暢玩形式開放；科幻樂園則以工業遺存改造的室內空間，設標準體驗與觀光兩種入場方式。建議把室內館安排在園區中段，讓小朋友在步行之間有休息時間。' },
          { type: 'p', text: '親子同行要留意三點：園區面積8.63平方公里，景點之間步行距離長，嬰兒車宜選避震較好的款式；大跳台出發區平台須乘斜行電梯，旺季排隊較久；園內場館會因賽事封閉部分區域，出發前先看官方公告。' },
          { type: 'p', text: '衚衕段的節奏可以放慢。什剎海全天開放，沿岸步道平坦，適合推車；三輪車衚衕遊由車夫帶路，長者與小童都不必走太多路；四合院家訪多為短時段參觀，讓小朋友看看門樓、影壁與院內格局，比單純拍照更具體。' }
        ]
      },
      {
        heading: '7、入園與預約準備：首鋼園、大跳台與世遺景點清單',
        blocks: [
          { type: 'p', text: '三個點的預約邏輯不同，分開處理最省事：' },
          {
            type: 'ul',
            items: [
              '首鋼園入園：據2022年2月媒體報道，園區實行預約入園，經「AI尚首鋼園」小程序預約，當時公佈開園時間7:00至20:00、可預約1至6天內名額，未提及實名要求；現行細則須以小程序當日公佈為準。',
              '大跳台參觀：據2023年3月報道須分時段預約，名額與時段以當日公佈為準；2026年安排須以官方公告為準，親子團與旺季出行宜提早核實。',
              '故宮博物院：實名預約、不設現場當日名額，名額於參觀前7日20:00開放，除法定節假日外週一全天閉館。',
              '頤和園：園中園逢週一閉園（重點節假日除外），公園正常開放，兩者時間不同。',
              '居庸關長城：按3月16日與10月8日兩個分段調整開放與停止檢票時間。'
            ]
          },
          { type: 'p', text: '另外，非中國籍客人進入北京部分景點須以護照預約及進入，報名時要提供護照資訊，出行時亦要攜帶。' }
        ]
      },
      {
        heading: '8、北京冬奧＋世遺5天：自由行與永安旅行團對照',
        blocks: [
          { type: 'p', text: '同一條冬奧加世遺的路線，自由行與跟團的分別主要在預約、交通與體力分配：' },
          {
            type: 'table',
            headers: ['比較項目', '自由行', '永安旅行團'],
            rows: [
              ['預約安排', '故宮、大跳台、入園須自行逐個預約', '景點由團隊統一安排，時段衝突由團隊處理'],
              ['跨區交通', '石景山、昌平與市中心須自行轉乘', '旅遊車點對點接駁'],
              ['景點銜接', '須自行計算開放時間，園中園週一閉園最易忽略', '已避開主要閉館日，遇封閉有替代安排'],
              ['行李與體力', '轉酒店自行搬運，長者負擔較大', '行李隨車運送'],
              ['資訊更新', '須自行留意官方公告變動', '出發前由團隊核對'],
              ['適合人群', '熟悉北京交通、想彈性加減日數者', '想在有限假期走完兩類地標者']
            ]
          },
          { type: 'p', text: '如果行程重點是首鋼園與世遺五景，又想省去逐個預約與跨區交通，跟團的編排會較直接；若想在衚衕多住兩晚、隨時改動路線，自由行彈性更大。永安旅遊的北京5天團以世遺五景配首鋼園為主軸，適合想在有限假期內一次走完兩類地標的旅客。' }
        ]
      }
    ],
    spots: ['前門大街', '天安門廣場', '故宮博物院', '什剎海荷花市場', '老北京胡同遊', '煙袋斜街', '頤和園', '首鋼園', '天壇公園', '明十三陵之定陵', '居庸關長城', '798藝術區'],
    itinerary: [
      { day: 1, text: '香港✈北京 ─ 前門大街、鮮魚口美食街（1小時）─ 晚餐 ─ 住宿酒店' },
      { day: 2, text: '北京 ─ 天安門廣場、《世界文化遺產》故宮（太和殿、中和殿、保和殿、御花園、養心殿）（3小時）─ 午餐 ─ 什剎海荷花市場、漫步老北京胡同、四合院家訪、煙袋斜街（3小時）─ 晚餐 ─ 住宿酒店' },
      { day: 3, text: '北京 ─ 《世界文化遺產》居庸關長城（2小時）─ 午餐 ─《世界文化遺產》明十三陵之定陵（2小時）─ 晚餐 ─ 住宿酒店' },
      { day: 4, text: '北京 ─《世界文化遺產》頤和園（2小時）─ 午餐 ─ 北京首鋼園～AI尚園區（觀看滑雪大跳台比賽場地）（1小時）─ 網紅商業街～華熙LIVE·五棵松、晚餐於美食街自理（2.5小時）─ 住宿酒店' },
      { day: 5, text: '北京 ─《世界文化遺產》天壇公園（祈年殿＋回音壁＋圜丘台）（2.5小時）─ 午餐 ─ 798藝術區（1小時）─ 北京✈香港' }
    ],
    relatedTourIds: ['CL-BJ05'],
    faqs: [
      { q: '首鋼園需要預約才可以入園嗎？', a: '據2022年2月媒體報道，園區實行預約入園，經「AI尚首鋼園」小程序預約，當時公佈可預約1至6天內名額，未提及實名要求；現行細則須以小程序當日公佈為準。' },
      { q: '大跳台參觀要怎樣安排？', a: '據2023年3月媒體報道，大跳台恢復參觀後須經「AI尚首鋼園」小程序分時段預約，名額與時段以當日公佈為準；2026年安排須以官方公告為準。' },
      { q: '頑酷心跳塔現在可以玩嗎？', a: '該項目於2025年5月25日至6月30日試運營，期內日常開放10:00至19:00，現已屆滿；2026年是否常態開放，須以首鋼園或首鋼體育官方公告為準。' },
      { q: '故宮即日到場可以入場嗎？', a: '不可以。故宮實行實名制預約及檢票，不設現場當日名額，名額於參觀前7日20:00起開放，僅限當日有效。' },
      { q: '故宮哪一天閉館？', a: '除法定節假日外，故宮博物院全年週一全天閉館；旺季與淡季的入館、閉館時間亦不同，出發前須先對清楚。' },
      { q: '持香港證件或非中國籍，預約故宮用甚麼證件？', a: '非內地觀眾可用港澳居民來往內地通行證、台灣居民來往大陸通行證、港澳台居民居住證、外國人永久居留身份證或護照預約；參加旅行團須於報名時提供護照資訊。' },
      { q: '頤和園、天壇與居庸關有閉園日嗎？', a: '頤和園園中園及部分院落逢週一閉園（重點節假日除外），公園正常開放；天壇與居庸關按季節分段開放，公園與景點入場時間不同。' },
      { q: '帶小朋友去首鋼園合適嗎？', a: '合適。園區有奈爾寶科技館與科幻樂園等室內項目，亦有高爐與跳台的視覺體驗；但面積8.63平方公里、步行距離長，建議把室內館安排在中段。' },
      { q: '5天時間夠不夠同時玩首鋼園與世遺五景？', a: '可以，但要取捨。首鋼園建議留半日至一日，世遺景點分散在市中心與昌平，故宮、頤和園、天壇各需半日以上；把首鋼園與衚衕段落排在相鄰時段，車程會較順。' },
      { q: '長者同行要注意甚麼？', a: '故宮由午門進入、自南向北單向參觀，出口在神武門或東華門，全程步行；居庸關坡度較陡，宜由南關入口起步。部分旅行團產品對60歲或以上長者有團費減免，細則以產品頁為準。' }
    ]
  },
  {
    id: 'korea-maple',
    imageUrl: '/images/vibrant-maple-leaves.webp',
    title: '韓國楓葉預測期出爐',
    summary: '絕對要私藏追「韓楓」打卡點 | 韓國10大紅葉秘境大公開 | 最早10月中進入紅葉全盛',
    tags: ['韓國紅葉', '首爾自由行', '紅葉預測', '追楓打卡'],
    publishedAt: '2026-10-08',
    lead: [
      '韓國紅葉由北向南推進，最早10月中進入紅葉全盛，首爾一般落在10月下旬至11月上旬。想在紅葉最盛期出發，先看預測期，再決定住宿分區與交通。',
      '本文整理紅葉預測期怎麼看、首爾近郊追楓點怎麼排、以及秋季出行的交通與住宿提醒。'
    ],
    sections: [
      {
        heading: '1、紅葉預測期怎麼看',
        blocks: [
          { type: 'p', text: '韓國氣象部門每年9月起陸續公佈紅葉預測，整體趨勢是由北向南、由高山向平地逐步轉紅。雪嶽山、五台山等高山最早，首爾市區與近郊約晚兩至三週。' },
          {
            type: 'ul',
            items: [
              '初紅：葉片開始轉色，遊人較少，適合怕擠的旅客。',
              '全盛：色彩最飽和，亦是團客最集中的時段。',
              '落葉：地上鋪滿紅葉，取景有另一種味道，但景觀已過高峰。'
            ]
          },
          { type: 'p', text: '預測期只是參考值，實際轉色仍受當年氣溫與日照影響，出發前宜再核對一次最新公佈。' }
        ]
      },
      {
        heading: '2、首爾近郊追楓點怎麼排',
        blocks: [
          { type: 'p', text: '首爾近郊的追楓點多數以一日遊方式串連，車程約一小時至兩小時。紅葉期交通最擠，建議平日前去，並把戶外步道放在上午。' },
          {
            type: 'img',
            url: 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=Korea%20autumn%20red%20maple%20leaves%20along%20a%20tree%20lined%20path%20at%20Nami%20Island%20vibrant%20fall%20colors%20travel%20photograph&image_size=landscape_4_3',
            caption: '韓國近郊楓葉步道，紅葉全盛期色彩最飽和'
          },
          {
            type: 'ul',
            items: [
              '南怡島：以林蔭大道聞名，紅葉與黃葉同時出現，需預留交通時間。',
              '內藏山：被視為韓國紅葉代表，全盛期人潮最多，建議早出發。',
              '首爾市區：德壽宮、昌慶宮一帶宮牆配紅葉，行程緊湊時可即日插入。'
            ]
          }
        ]
      },
      {
        heading: '3、秋季出行的交通與住宿提醒',
        blocks: [
          { type: 'p', text: '紅葉期是韓國全年其中一個旅遊高峰，機票與近郊住宿都宜提早預訂。自駕遇上週末易塞車，改用地鐵加巴士的一日遊接駁反而更穩。' },
          {
            type: 'ul',
            items: [
              '住宿分區：以地鐵轉乘方便的區域為首選，減少每日通勤時間。',
              '穿著：日夜溫差大，洋蔥式穿搭最實際。',
              '拍照：清晨光線較柔，亦較容易避開人潮。'
            ]
          }
        ]
      }
    ],
    faqs: [
      { q: '紅葉全盛期大約在什麼時候？', a: '高山最早10月中，首爾市區與近郊一般落在10月下旬至11月上旬。' },
      { q: '跟團還是自由行適合追楓？', a: '近郊點位交通較分散，一日遊或跟團可省下接駁時間；只玩首爾市區則自由行已足夠。' },
      { q: '出發前還要注意什麼？', a: '紅葉期天氣轉涼，且景點人潮多，建議提前預訂並預留交通時間。' }
    ]
  },
  {
    id: 'jiuzhaigou',
    imageUrl: '/images/jiuzhaigou.webp',
    title: '人間仙境 · 九寨溝',
    summary: '必去世界自然遺產！九寨溝夏天避暑、秋賞彩林、冬日絕景！如果你渴望尋找一片靜謐曠白…',
    tags: ['九寨溝', '世界自然遺產', '秋賞彩林', '四川旅遊'],
    publishedAt: '2026-09-21',
    lead: [
      '九寨溝是中國首批世界自然遺產之一，以高山湖泊、瀑布與彩林著稱。溝內海拔較高、景點分散，行程節奏與季節選擇直接影響體驗。',
      '本文整理四季差異、溝內動線與出行準備。'
    ],
    sections: [
      {
        heading: '1、四季各有不同風景',
        blocks: [
          { type: 'p', text: '九寨溝的景觀隨季節變化明顯：夏天水量充沛、氣溫涼爽，適合避暑；秋天彩林配湖水，被視為一年之中色彩最豐富的時段；冬季部分海子結冰，人少而安靜。' },
          {
            type: 'ul',
            items: [
              '夏季：瀑布水量足，日間涼爽，午後機會有陣雨。',
              '秋季：彩林與湖水同框，是攝影最集中的季節。',
              '冬季：遊人最少，部分路段與湖面結冰，須留意開放情況。'
            ]
          }
        ]
      },
      {
        heading: '2、溝內動線怎麼走',
        blocks: [
          { type: 'p', text: '九寨溝呈Y字形分佈，一般以觀光車接駁配合步行棧道。建議上午先往最遠處，再沿棧道逐段往回走，可避開同一時段的人流。' },
          {
            type: 'img',
            url: 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=Jiuzhaigou%20valley%20turquoise%20lakes%20with%20colorful%20autumn%20forest%20Sichuan%20China%20travel%20photograph&image_size=landscape_4_3',
            caption: '九寨溝海子與彩林，秋季色彩最為豐富'
          },
          { type: 'p', text: '棧道段落長短不一，穿好走的鞋子比帶太多器材更重要；海拔較高，頭一兩天宜放慢節奏。' }
        ]
      },
      {
        heading: '3、出行準備與注意事項',
        blocks: [
          {
            type: 'ul',
            items: [
              '門票與觀光車一般需提前預約，旺季更宜早安排。',
              '早晚溫差大，外套與雨具建議隨身。',
              '留意景區開放區域公告，部分路段會按季節調整。'
            ]
          }
        ]
      }
    ],
    faqs: [
      { q: '哪個季節最值得去？', a: '秋天彩林配湖水最受歡迎；夏天適合避暑，冬天則人少安靜但部分區域受結冰影響。' },
      { q: '需要走很多路嗎？', a: '溝內以觀光車接駁配合棧道步行，仍需一定體力，建議穿好走的鞋。' },
      { q: '要提前預約嗎？', a: '旺季門票與觀光車一般需要提前預約，實際安排以景區公告為準。' }
    ]
  },
  {
    id: 'egypt',
    imageUrl: '/images/egypt.webp',
    title: '埃及 · 勇闖法老王國度',
    summary: '埃及必去景點全攻略：除了金字塔，這8個地方更震撼！',
    tags: ['埃及', '金字塔', '尼羅河', '法老王古蹟'],
    publishedAt: '2026-08-14',
    lead: [
      '埃及的看點不止金字塔：神廟、陵墓與尼羅河沿岸的城市，構成了一條完整的古文明路線。要看得舒服，季節與動線同樣重要。',
      '本文整理必去景點、順序建議與出行準備。'
    ],
    sections: [
      {
        heading: '1、除了金字塔，還有這些必去',
        blocks: [
          { type: 'p', text: '埃及的主要古蹟集中於開羅、盧克索與阿斯旺一線，沿尼羅河由北往南或由南往北串連最順。' },
          {
            type: 'ul',
            items: [
              '吉薩金字塔與獅身人面像：埃及最標誌性的景觀。',
              '帝王谷與哈特謝普蘇特神廟：盧克索西岸的陵墓與神廟群。',
              '卡納克與盧克索神廟：石柱大廳規模震撼，建議留足時間。',
              '阿布辛貝神廟：需清晨出發，日照角度是觀賞重點之一。'
            ]
          }
        ]
      },
      {
        heading: '2、動線與季節怎麼安排',
        blocks: [
          { type: 'p', text: '夏季高溫明顯，戶外古蹟多無遮擋，行程宜避開正午時段。冬季氣溫較舒適，是最多人選擇的出行季節，同時亦是行程最滿的時候。' },
          {
            type: 'img',
            url: 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=Egypt%20pyramids%20of%20Giza%20with%20the%20Sphinx%20at%20golden%20sunset%20desert%20travel%20photograph&image_size=landscape_4_3',
            caption: '吉薩金字塔與獅身人面像，日落時分光線最柔和'
          },
          { type: 'p', text: '尼羅河遊船是常見的串連方式，日間看沿岸景觀、晚上移動，可省下部分車程。' }
        ]
      },
      {
        heading: '3、出行準備',
        blocks: [
          {
            type: 'ul',
            items: [
              '防曬與補水：帽子、太陽眼鏡與水壺是基本配備。',
              '門票與拍照：部分古蹟內部攝影須另購票，以現場公告為準。',
              '著裝：進入部分宗教場所需注意衣著。'
            ]
          }
        ]
      }
    ],
    faqs: [
      { q: '什麼季節去最舒服？', a: '冬季氣溫較舒適，是較多旅客選擇的季節；夏季高溫明顯，行程宜避開正午。' },
      { q: '主要景點集中在哪？', a: '以開羅、盧克索與阿斯旺一線為主，可沿尼羅河串連。' },
      { q: '參觀古蹟有什麼要注意？', a: '部分陵墓內部攝影須另購票，宗教場所亦需注意衣著。' }
    ]
  },
  {
    id: 'vietnam',
    imageUrl: '/images/vietnam-travel-guide.webp',
    title: '越南 · 南越到北越旅遊懶人包',
    summary: '越南是一個充滿文化、歷史的國度，從南到北各有特色，無論是美食、風景還是人文都值得細味。',
    tags: ['越南', '河內', '胡志明市', '下龍灣'],
    publishedAt: '2026-07-30',
    lead: [
      '越南南北狹長，氣候與城市氣質差異明顯：南越節奏較鬆，北越偏歷史與山水。選擇南越或北越，往往比選擇天數更影響體驗。',
      '本文整理南北差異、熱門路線與出行提醒。'
    ],
    sections: [
      {
        heading: '1、南越與北越差在哪',
        blocks: [
          { type: 'p', text: '南越以胡志明市為中心，氣候較熱，市集與咖啡館密集；北越以河內為中心，歷史建築較多，近郊可接世界自然遺產下龍灣。' },
          {
            type: 'ul',
            items: [
              '南越：胡志明市、古芝地道、湄公河三角洲。',
              '中越：峴港、會安古鎮，適合結合海灘與古城。',
              '北越：河內、下龍灣、沙壩梯田。'
            ]
          }
        ]
      },
      {
        heading: '2、路線怎麼串',
        blocks: [
          { type: 'p', text: '若只有五天左右，建議集中一個區域，避免南北兩端都要飛。中越的峴港進、會安住，是近年較受歡迎的組合。' },
          {
            type: 'img',
            url: 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=Vietnam%20Ha%20Long%20Bay%20limestone%20karsts%20with%20wooden%20boats%20sunrise%20mist%20travel%20photograph&image_size=landscape_4_3',
            caption: '下龍灣石灰岩島群，清晨光線與薄霧較易取景'
          },
          { type: 'p', text: '下龍灣多數以過夜船形式遊覽，日間安排活動、晚上停在灣內，行程節奏與普通觀光不同。' }
        ]
      },
      {
        heading: '3、出行提醒',
        blocks: [
          {
            type: 'ul',
            items: [
              '簽證與入境要求按國籍不同，出發前須確認。',
              '街頭過馬路車流密集，建議跟隨當地節奏慢行。',
              '飲食以熟食為主，腸胃較敏感者宜留意。'
            ]
          }
        ]
      }
    ],
    faqs: [
      { q: '第一次去越南，選南越還是北越？', a: '想看山水與世界自然遺產選北越；想輕鬆逛市集與咖啡館，南越較合適。' },
      { q: '五天夠玩嗎？', a: '建議集中在一個區域，避免南北兩端都要飛。' },
      { q: '需要辦簽證嗎？', a: '簽證與入境要求按國籍不同，建議出發前先確認。' }
    ]
  },
  {
    id: 'wenzhou',
    imageUrl: '/images/osaka-kyoto-guide.webp',
    title: '日本大阪,京都五日遊',
    summary: '暢遊關西雙城！京都漫步清水寺、伏見稻荷打卡；大阪掃盡心齋橋、黑門市場美食，食玩買一次過大滿足！',
    tags: ['大阪', '京都', '關西自由行', '美食購物'],
    publishedAt: '2026-06-18',
    lead: [
      '大阪與京都相距約半小時車程，一個以美食購物見長，一個以寺院與老街聞名。五日行程剛好可以兩邊各留兩天，中間一天作緩衝。',
      '本文整理雙城動線、交通票券與行程排序建議。'
    ],
    sections: [
      {
        heading: '1、五日雙城動線怎麼排',
        blocks: [
          { type: 'p', text: '常見做法是抵達關西機場後先到大阪，中段前往京都，最後一晚回到大阪方便購物與返程。這樣可減少搬酒店次數。' },
          {
            type: 'ul',
            items: [
              '第1至2天：大阪市區，心齋橋、道頓堀、黑門市場。',
              '第3至4天：京都，清水寺、祇園、伏見稻荷大社。',
              '第5天：大阪補購物或加遊近郊，再前往機場。'
            ]
          }
        ]
      },
      {
        heading: '2、交通與票券',
        blocks: [
          { type: 'p', text: '關西機場往返市區以鐵路為主，票種選擇多，先確認住宿位置再挑票券會更划算。京都市內以巴士與地鐵配合步行。' },
          {
            type: 'img',
            url: 'https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=Kyoto%20Fushimi%20Inari%20thousands%20of%20red%20torii%20gates%20path%20traditional%20Japan%20travel%20photograph&image_size=landscape_4_3',
            caption: '伏見稻荷大社千本鳥居，清晨人潮較少'
          },
          { type: 'p', text: '熱門寺院早上開門時段人最少，想拍照建議一早前往，下午再安排市區購物。' }
        ]
      },
      {
        heading: '3、住宿與季節提醒',
        blocks: [
          {
            type: 'ul',
            items: [
              '賞櫻與賞楓期間房價明顯上升，須提早預訂。',
              '心齋橋一帶交通方便但較嘈，重視安靜可選梅田或京都站周邊。',
              '購物退稅須留意各店門檻與辦理時間。'
            ]
          }
        ]
      }
    ],
    faqs: [
      { q: '五天的行程會不會太趕？', a: '大阪與京都各留兩天、中間一天緩衝較順，不建議再加入第三個城市。' },
      { q: '住大阪還是京都好？', a: '想集中購物與晚間活動可住大阪；想早上去寺院取景則住京都較方便。' },
      { q: '什麼時候去最貴？', a: '賞櫻與賞楓期間房價與機票明顯上升，須提早預訂。' }
    ]
  }
]

export function getGuideById(id: string): Guide | undefined {
  return guides.find(g => g.id === id)
}

// 旅游产品列表
export const tours: Tour[] = [
  {
    id: 'CR-GLG04',
    code: 'CR-GLG04',
    title: '【金牌桂林】桂林 灕江 陽朔 高鐵4天',
    subtitle: '甲天下山水 灕江精華遊',
    image: 'https://images.unsplash.com/photo-1537531383496-f4749b8032cf?w=800&q=80',
    duration: '4天3晚',
    category: 'china-long',
    price: 699,
    originalPrice: 999,
    tags: ['限定優惠', '高鐵直達'],
    highlight: '國家5A景區 灕江精華遊 陽朔西街',
    departure: '天天出發',
    rating: 4.8,
    sold: 2341
  },
  {
    id: 'CL-ZJJ06',
    code: 'CL-ZJJ06',
    title: '<香港直航>仙境張家界純玩直航6天團',
    subtitle: '提升全程入住當地5星標準酒店',
    image: 'https://images.unsplash.com/photo-1513415756790-2ac1db1297d0?w=800&q=80',
    duration: '6天5晚',
    category: 'china-long',
    price: 999,
    tags: ['純玩', '五星酒店'],
    highlight: '張家界國家森林公園 天門山 玻璃棧道',
    departure: '逢週二、四、六',
    rating: 4.9,
    sold: 1856
  },
  {
    id: 'CR-GZX05',
    code: 'CR-GZX05',
    title: '【多彩貴州】黃果樹瀑布 千戶苗寨高鐵5天',
    subtitle: '亞洲第一大瀑布 世界最大苗寨',
    image: 'https://images.unsplash.com/photo-1528164344705-47542687000d?w=800&q=80',
    duration: '5天4晚',
    category: 'china-long',
    price: 1299,
    tags: ['熱賣'],
    highlight: '黃果樹大瀑布 西江千戶苗寨 小七孔',
    departure: '逢週一、三、五',
    rating: 4.7,
    sold: 1523
  },
  {
    id: 'CL-KNB05',
    code: 'CL-KNB05',
    title: '《三省聯遊》貴州 湖南 廣西 直航5天團',
    subtitle: '暑假純玩特惠',
    image: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=800&q=80',
    duration: '5天4晚',
    category: 'china-long',
    price: 1599,
    originalPrice: 1899,
    tags: ['特惠', '純玩'],
    highlight: '張家界 黃果樹 桂林山水 三省聯遊',
    departure: '逢週三、六',
    rating: 4.6,
    sold: 987
  },
  {
    id: 'JJH02',
    code: 'JJH02',
    title: '(深中)五星江海碧桂園海鮮自助晚餐2天團',
    subtitle: '五星酒店 海鮮自助晚餐',
    image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80',
    duration: '2天1晚',
    category: 'guangdong',
    price: 369,
    tags: ['熱賣', '五星'],
    highlight: '江海碧桂園酒店 海鮮自助晚餐 深中通道',
    departure: '天天出發',
    rating: 4.5,
    sold: 3421
  },
  {
    id: 'CS-JX03',
    code: 'CS-JX03',
    title: '江西大餘丫山度假村3天純玩團',
    subtitle: '森林溫泉 生態度假',
    image: 'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=800&q=80',
    duration: '3天2晚',
    category: 'guangdong',
    price: 599,
    tags: ['純玩', '溫泉'],
    highlight: '丫山森林公園 溫泉度假村 客家美食',
    departure: '逢週五',
    rating: 4.7,
    sold: 1234
  },
  {
    id: 'HK-AS-CTS-A-05',
    code: 'HK-AS-CTS-A-05',
    title: '北海道經典皇牌登別小樽溫泉5天',
    subtitle: '日式溫泉酒店一泊兩食',
    image: 'https://images.unsplash.com/photo-1542640244-7e672d6cef4e?w=800&q=80',
    duration: '5天4晚',
    category: 'asia',
    price: 4999,
    tags: ['熱賣', '溫泉'],
    highlight: '登別地獄谷 小樽運河 札幌 狸小路',
    departure: '逢週三、六',
    rating: 4.9,
    sold: 2156
  },
  {
    id: 'HK-AS-VTE-A-06',
    code: 'HK-AS-VTE-A-06',
    title: '老撾 萬榮 琅勃拉邦 深度文化探索6天',
    subtitle: '全程五星酒店 包簽證費用',
    image: 'https://images.unsplash.com/photo-1528181304800-259b08848526?w=800&q=80',
    duration: '6天5晚',
    category: 'asia',
    price: 5699,
    tags: ['文化', '五星'],
    highlight: '萬榮坦江溶洞 琅勃拉邦古城 僧侶佈施',
    departure: '逢週二、五',
    rating: 4.8,
    sold: 876
  },
  {
    id: 'HK-LH-BRU-A-10',
    code: 'HK-LH-BRU-A-10',
    title: '暢遊歐洲5國風光 首次歐遊推薦10天',
    subtitle: '德 法 荷 比 瑞',
    image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800&q=80',
    duration: '10天8晚',
    category: 'long-haul',
    price: 12999,
    originalPrice: 15999,
    tags: ['特惠', '經典'],
    highlight: '巴黎鐵塔 羅浮宮 萊茵河 阿爾卑斯山',
    departure: '每月多團',
    rating: 4.9,
    sold: 1432
  },
  {
    id: 'LH-DDSS06',
    code: 'LH-DDSS06',
    title: '杜拜 阿布扎比 沙迦 皇宮級享受6天團',
    subtitle: '住進酋長皇宮 一圓奢華美夢',
    image: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&q=80',
    duration: '6天5晚',
    category: 'long-haul',
    price: 8999,
    tags: ['奢華', '皇宮'],
    highlight: '酋長皇宮酒店 哈里發塔 棕櫚島 沙漠衝沙',
    departure: '逢週四',
    rating: 4.8,
    sold: 765
  },
  {
    id: 'HK-AS-VTE-B-05',
    code: 'HK-AS-VTE-B-05',
    title: '老撾 琅勃拉邦 文化探索5天',
    subtitle: '香港航空直航萬象',
    image: 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?w=800&q=80',
    duration: '5天4晚',
    category: 'asia',
    price: 4299,
    tags: ['文化'],
    highlight: '琅勃拉邦古城 香通寺 普西山 寮國高鐵',
    departure: '逢週二、五',
    rating: 4.7,
    sold: 654
  },
  {
    id: 'CS-TF02',
    code: 'CS-TF02',
    title: '中山金獎脆肉鯇名菜必食石歧乳鴿宴純玩2天',
    subtitle: '美食之旅 必食名菜',
    image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&q=80',
    duration: '2天1晚',
    category: 'guangdong',
    price: 299,
    tags: ['美食', '純玩'],
    highlight: '脆肉鯇 石歧乳鴿 中山美食之旅',
    departure: '天天出發',
    rating: 4.6,
    sold: 2876
  },
  {
    id: 'CL-BJ05',
    code: 'CL-BJ05',
    title: '北京5天團·皇牌世界遺產之旅',
    subtitle: '故宮 頤和園 天壇 居庸關長城 定陵 + 首鋼園滑雪大跳台',
    image: '/images/beijing.webp',
    duration: '5天4晚',
    category: 'china-long',
    price: 4499,
    originalPrice: 5099,
    tags: ['純玩', '無購物', '世界遺產'],
    highlight: '居庸關長城 頤和園 故宮 天壇公園 明十三陵之定陵 首鋼園滑雪大跳台 四合院家訪 什剎海',
    departure: '逢週三、六',
    rating: 4.9,
    sold: 1682
  }
]

// 旅游详情页数据
/** 行程概覽的圖文特性卡 */
export interface OverviewFeature {
  icon: string
  title: string
  points: string[]
}

export interface TourOverview {
  image: string
  features: OverviewFeature[]
}

/** 每日行程分段類型 */
export type ItinerarySegmentKind = 'transport' | 'meal' | 'sight' | 'hotel'

/** 每日行程分段（交通 / 餐食 / 景點 / 酒店）；有 segments 時以分段版式呈現 */
export interface ItinerarySegment {
  kind: ItinerarySegmentKind
  /** 時段標籤，如「交通 · 上午」 */
  period: string
  /** 主要內容 */
  text?: string
  /** 時長說明，如「行駛時長：約2小時30分鐘」 */
  duration?: string
  /** 名稱（景點／酒店） */
  name?: string
  /** 門票說明，如「無需門票」「已含門票」 */
  ticket?: string
  /** 評分（景點／酒店） */
  score?: number
  /** 類型標籤（酒店，如「豪華型」） */
  type?: string
  /** 圖片 */
  images?: string[]
  /** 描述 */
  desc?: string
}

/** 每日行程（時間軸單日） */
export interface ItineraryDay {
  day: number
  title: string
  /** 地點鏈（中文） */
  route: string[]
  /** 地點鏈（英文，取不到對照時回退中文） */
  routeEn: string[]
  image: string
  meals: { breakfast: string; lunch: string; afternoonTea?: string; dinner: string }
  hotel: string
  content: string
  /** 特別出發日期提示 */
  note?: string
  /** 分段詳情（交通／餐食／景點／酒店） */
  segments?: ItinerarySegment[]
}

export interface ReviewScoreItem {
  label: string
  score: number
}

export interface ReviewItem {
  name: string
  date: string
  score: number
  tag: string
  routeCode: string
  content: string
  images: string[]
  scores: ReviewScoreItem[]
}

export interface TourReviews {
  score: number
  total: number
  goodRate: number
  summary: ReviewScoreItem[]
  list: ReviewItem[]
}

export interface TourDetail extends Tour {
  gallery: string[]
  /** 產品賣點（由 highlight 拆出） */
  highlights: string[]
  /** 集合地點 */
  meetingPoint: string
  /** 行程概覽（全寬大圖 + 圖文特性卡） */
  overview: TourOverview
  /** 每日行程（時間軸） */
  itinerary: ItineraryDay[]
  inclusions: string[]
  exclusions: string[]
  notes: string[]
  /** 客人評價 */
  reviews: TourReviews
  dates: { date: string; price: number; available: boolean }[]
}

function catalogToTour(item: CatalogTour): Tour {
  return {
    id: item.id,
    code: item.tourCode,
    title: item.title,
    subtitle: `${item.destination} · ${item.days}天精選行程`,
    image: item.imageUrl,
    duration: `${item.days}天`,
    category: item.category,
    price: item.price,
    tags: item.services.length ? item.services.slice(0, 3) : [item.categoryName],
    highlight: item.title,
    departure: item.departureSchedule,
    rating: item.rating,
    sold: 600 + (item.id.charCodeAt(0) * 13 + item.id.length * 97) % 1900
  }
}

// 地點英文對照（取不到時回退中文原文）
const EN_TERMS: Record<string, string> = {
  香港: 'Hong Kong',
  北京: 'Beijing',
  上海: 'Shanghai',
  河源: 'Heyuan',
  江門: 'Jiangmen',
  臺山: 'Taishan',
  惠州: 'Huizhou',
  東莞: 'Dongguan',
  清遠: 'Qingyuan',
  廣州: 'Guangzhou',
  佛山: 'Foshan',
  中山: 'Zhongshan',
  珠海: 'Zhuhai',
  桂林: 'Guilin',
  陽朔: 'Yangshuo',
  廣西: 'Guangxi',
  重慶: 'Chongqing',
  新疆: 'Xinjiang',
  江南: 'Jiangnan',
  長江三峽: 'Yangtze Gorges',
  越南: 'Vietnam',
  日本: 'Japan',
  韓國: 'Korea',
  尼泊爾: 'Nepal',
  老撾: 'Laos',
  歐洲: 'Europe',
  杜拜: 'Dubai'
}

function toEnglish(token: string): string {
  const hit = Object.entries(EN_TERMS).find(([zh]) => token.includes(zh))
  return hit ? token.replace(hit[0], hit[1]) : token
}

// ===== 個別產品：依官方行程表擴寫的詳情內容（未列出的產品沿用上方通用生成） =====
type DetailOverride = Partial<
  Pick<
    TourDetail,
    'gallery' | 'tags' | 'highlights' | 'meetingPoint' | 'overview' | 'itinerary' | 'inclusions' | 'exclusions' | 'notes' | 'dates'
  >
>

/** 依「平日／週末」雙價生成出發日期（示範數據） */
function seasonDates(start: string, end: string, weekdayPrice: number, weekendPrice: number): TourDetail['dates'] {
  const parse = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y!, m! - 1, d!)
  }
  const list: TourDetail['dates'] = []
  const cursor = parse(start)
  const last = parse(end)
  while (cursor <= last) {
    const weekday = cursor.getDay()
    list.push({
      date: `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`,
      price: weekday === 0 || weekday === 6 ? weekendPrice : weekdayPrice,
      available: true
    })
    cursor.setDate(cursor.getDate() + 1)
  }
  return list
}

/** 河源葉園溫泉 2 天團：平日 HK$299、週末 HK$399（大小同價） */
const HEYUAN_DATES = seasonDates('2026-12-19', '2027-01-31', 299, 399)

/** 廣東短線團共用備註（官方備註須知） */
const GD_NOTES: string[] = [
  '團費未包旅遊服務費每天 HK$80/人（已包括導遊及司機），請客人必須於完團時繳交指定金額之旅遊服務費。',
  '行程、膳食、酒店的安排次序以接待社為準，如有變動，恕不另行通知。',
  '所住酒店在未獲有關單位按國家規定的標準正式評級期間，本社以「五星標準」或「四星標準」標示酒店級數，以便客人參考；請客人自備泳衣泳褲方可進入 SPA 或溫泉泳池區域；因季節性、清潔、特殊情況關閉 SPA 或溫泉泳池不作另行通知。',
  '團隊在旅途中因車輛機械故障、塞車、輪渡取消等不可抗力因素導致行程影響或延誤，我社將不作任何性質補償，如產生費用將由旅客自付。',
  '大陸人士報名：須繳付 HK$50 國內人士附加費。',
  '此團不設香港領隊隨團出發。',
  '團費價格會因應旺季日子及當地供應商價格調整，一切價格以報名時為準。',
  '確保消費權益，詳情請閱讀收據、報名及責任細則。'
]

/** 廣東短線團共用不包項目 */
const GD_EXCLUSIONS: string[] = [
  '旅遊服務費每位每天 HK$80（已包括導遊及司機，完團時繳交）',
  '大陸人士報名附加費 HK$50',
  '行程表外之自選活動及收費項目費用',
  '酒店房內消費及洗衣服務',
  '個人旅遊保險',
  '因不可抗力因素（機械故障、塞車、輪渡取消等）而產生之額外費用'
]

const DETAIL_OVERRIDES: Record<string, DetailOverride> = {
  CHY140: {
    tags: ['溫泉', '純玩'],
    highlights: [
      '純玩團 · 不設旅遊購物點',
      '入住河源《葉園溫泉度假村》',
      '任浸超 60 個美容潤膚弱鹼性溫泉池',
      '品嘗馳名八刀湯 · 東江鹹香雞'
    ],
    meetingPoint: '深圳灣口岸 08:30 / 福田口岸（11 號門外）09:30',
    overview: {
      image: '/images/river-1.webp',
      features: [
        {
          icon: 'i-lucide-sparkles',
          title: '純玩享受 · 不設購物點',
          points: [
            '純玩團！不設旅遊購物點',
            '不設自費門票，真正享受旅遊樂趣',
            '此團不設香港領隊隨團出發'
          ]
        },
        {
          icon: 'i-lucide-bed-double',
          title: '尊貴入住 · 葉園溫泉度假村',
          points: [
            '每團前 6 位報名，可升級入住獨立溫泉池房或麻將雙人房（二選一）',
            '任浸超 60 個美容潤膚弱鹼性溫泉池',
            '設客家園屋區、動感水療區、神秘神山溶洞區、客家草藥池區、親親魚療等'
          ]
        },
        {
          icon: 'i-lucide-utensils',
          title: '品嘗美食 · 馳名佳餚',
          points: [
            '午餐：馳名八刀湯',
            '晚餐：東江鹹香雞',
            '第二天午餐：馳名客家粉塵鴨',
            '酒店自助早餐'
          ]
        },
        {
          icon: 'i-lucide-map-pin',
          title: '打卡景點 · 客家文化',
          points: [
            '客家女奇妙樂園（還原客家文化場景）',
            '河源《葉園溫泉度假村》網紅溫泉打卡'
          ]
        }
      ]
    },
    itinerary: [
      {
        day: 1,
        title: '深圳集合 · 河源葉園溫泉度假村',
        route: ['深圳指定關口', '葉園溫泉度假村', '美容潤膚弱鹼性溫泉', '東江鹹香雞晚宴'],
        routeEn: ['Shenzhen Border', 'Yeyuan Hot Spring Resort', 'Beauty Alkaline Hot Spring', 'Dongjiang Salt-baked Chicken Dinner'],
        image: '/images/heyuan-1.webp',
        meals: {
          breakfast: '—',
          lunch: '馳名八刀湯',
          afternoonTea: '簡約下午茶（粗糧小食、水果、冷飲、熱飲、雪糕等）',
          dinner: '東江鹹香雞'
        },
        hotel: '河源《葉園溫泉度假村》',
        content: '早上於深圳指定關口集合，乘旅遊車前往河源，午餐品嘗當地馳名【八刀湯】。餐後入住河源《葉園溫泉度假村》，每團前 6 位報名可升級入住獨立溫泉池房或麻將雙人房（二選一）。度假村內任浸超過 60 個美容潤膚弱鹼性溫泉池，另設客家園屋區、動感水療區、神秘神山溶洞區、客家草藥池區及親親魚療等，讓身心徹底放鬆。午後安排約下午茶時段，備有粗糧小食、水果、冷飲、熱飲及雪糕等（按酒店開放時間提供）。晚上享用【東江鹹香雞】風味晚餐，餐後可繼續享受酒店各項溫泉與水療設施。',
        note: '酒店設施及部份收費項目的開放時間以酒店公示為準，如遇不可抗力因素導致不能使用，恕我社不另行通知及不作任何賠償。',
        segments: [
          {
            kind: 'transport',
            period: '交通 · 上午',
            duration: '行駛時長：約2小時30分鐘',
            text: '深圳指定關口集合出發，乘旅遊車前往河源'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嘗當地馳名【八刀湯】'
          },
          {
            kind: 'hotel',
            period: '酒店 · 下午',
            name: '河源《葉園溫泉度假村》',
            score: 4.8,
            type: '豪華型',
            images: ['/images/heyuan-hotel.webp'],
            desc: '任浸超 60 個美容潤膚弱鹼性溫泉池，設客家園屋區、動感水療區、神秘神山溶洞區、客家草藥池區、親親魚療等；每團前 6 位報名可升級入住獨立溫泉池房或麻將雙人房（二選一）。'
          },
          {
            kind: 'meal',
            period: '下午茶 · 下午',
            text: '簡約下午茶：粗糧小食、水果、冷飲、熱飲、雪糕等（按酒店開放時間提供）'
          },
          {
            kind: 'meal',
            period: '晚餐 · 晚上',
            text: '享用【東江鹹香雞】風味晚餐，餐後可繼續享受酒店溫泉及水療設施'
          }
        ]
      },
      {
        day: 2,
        title: '酒店自助早餐 · 客家女奇妙樂園 · 返程深圳',
        route: ['葉園溫泉度假村', '客家女奇妙樂園', '深圳關口'],
        routeEn: ['Yeyuan Hot Spring Resort', 'Hakka Women Wonderland', 'Shenzhen Border'],
        image: '/images/heyuan-1.webp',
        meals: {
          breakfast: '酒店自助早餐',
          lunch: '馳名客家粉塵鴨',
          dinner: '—'
        },
        hotel: '—',
        content: '於酒店享用自助早餐後，繼續享受度假村設施，約 11:00 退房。午餐品嘗【馳名客家粉塵鴨】，隨後前往打卡景點《客家女奇妙樂園》，園區還原傳統客家文化場景，適合拍照留念。遊畢乘旅遊車返回深圳關口送團，結束愉快旅程。',
        segments: [
          {
            kind: 'meal',
            period: '早餐 · 上午',
            text: '酒店自助早餐，餐後繼續享受度假村設施，約 11:00 退房'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嘗【馳名客家粉塵鴨】'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '客家女奇妙樂園',
            ticket: '無需門票',
            score: 4.5,
            images: ['/images/heyuan-detail-1.webp'],
            duration: '活動時長：約1小時30分鐘',
            desc: '園區還原傳統客家文化場景，適合拍照留念，感受地道客家風情。'
          },
          {
            kind: 'transport',
            period: '交通 · 下午',
            text: '乘旅遊車返回深圳關口送團，結束愉快旅程'
          }
        ]
      }
    ],
    inclusions: [
      '行程所列之往返交通及當地旅遊車接送',
      '行程所列酒店住宿（標準雙人房，兩人一房）',
      '行程所列膳食（馳名八刀湯、東江鹹香雞、酒店自助早餐等）',
      '行程所列景點第一道門票（葉園溫泉度假村、客家女奇妙樂園）',
      '專業導遊及司機服務',
      '旅行社責任保險'
    ],
    exclusions: [
      '旅遊服務費每位每天 HK$80（已包括導遊及司機，完團時繳交）',
      '大陸人士報名附加費 HK$50',
      '行程表外之自選活動及收費項目費用',
      '酒店房內消費及洗衣服務',
      '個人旅遊保險',
      '因不可抗力因素（機械故障、塞車、輪渡取消等）而產生之額外費用'
    ],
    notes: [
      '團費未包旅遊服務費每天 HK$80/人（已包括導遊及司機），請客人必須於完團時繳交指定金額之旅遊服務費。',
      '行程、膳食、酒店的安排次序以接待社為準，如有變動，恕不另行通知。',
      '所住酒店在未獲有關單位按國家規定的標準正式評級期間，本社以「五星標準」或「四星標準」標示酒店級數，以便客人參考；請客人自備泳衣泳褲方可進入 SPA 或溫泉泳池區域；因季節性、清潔、特殊情況關閉 SPA 或溫泉泳池不作另行通知。',
      '團隊在旅途中因車輛機械故障、塞車、輪渡取消等不可抗力因素導致行程影響或延誤，我社將不作任何性質補償，如產生費用將由旅客自付。',
      '大陸人士報名：須繳付 HK$50 國內人士附加費。',
      '此團不設香港領隊隨團出發。',
      '團費價格會因應旺季日子及當地供應商價格調整，一切價格以報名時為準。',
      '確保消費權益，詳情請閱讀收據、報名及責任細則。'
    ],
    dates: HEYUAN_DATES
  },
  // 江門 3 天 · 兩晚連住臺山《喜運來溫泉度假村》；平日 HK$459／週末 HK$599
  CJM093: {
    tags: ['溫泉', '純玩', '美食'],
    highlights: [
      '純玩團 · 不設旅遊購物點',
      '兩晚連住臺山《喜運來溫泉度假村》',
      '任浸富硒溫泉「廣東第一泉」· 超過 20 多個園林大溫泉',
      '品嚐【馳名臺山五味鵝】· 招牌荔枝柴燒雞',
      '暢遊五邑最大海味乾貨市場'
    ],
    meetingPoint: '08:30 福田口岸（11 號門外）/ 09:30 深圳灣口岸',
    gallery: ['/images/jiangmen-1.webp', '/images/jiangmen-2.webp', '/images/river-1.webp', '/images/heyuan-detail-1.webp'],
    overview: {
      image: '/images/river-1.webp',
      features: [
        {
          icon: 'i-lucide-sparkles',
          title: '純玩享受 · 不設購物點',
          points: [
            '純玩團！不設旅遊購物點',
            '不設自費門票，真正享受旅遊樂趣',
            '此團不設香港領隊隨團出發'
          ]
        },
        {
          icon: 'i-lucide-waves',
          title: '兩晚連住 · 喜運來溫泉度假村',
          points: [
            '無限任浸富硒溫泉（被譽為「廣東第一泉」），有超過 20 多個園林大溫泉',
            '尊享酒店恆溫泳池、親親魚療、納米汗蒸',
            '特色「以色列鹽浴」（包體驗壹次）',
            '可加 HK$200/間/2 晚升級入住新裝修 3 號樓客房（帶浴缸式泡池，只有大床）'
          ]
        },
        {
          icon: 'i-lucide-utensils',
          title: '品嚐美食 · 招牌佳餚',
          points: [
            '午餐：招牌七彩撈雞 + 馳名飄香黃鱔飯',
            '晚餐：招牌荔枝柴燒雞（每圍 2 只）',
            '第二天午餐：客家鹹香雞 + 春砂仁燜山泉吊水鯇魚',
            '第三天午餐：馳名臺山五味鵝'
          ]
        },
        {
          icon: 'i-lucide-map-pin',
          title: '暢遊景點 · 五邑海味市場',
          points: [
            '五邑最大海味乾貨市場',
            '下午茶：地道陳皮綠豆沙',
            '臺山《喜運來溫泉度假村》網紅溫泉打卡'
          ]
        }
      ]
    },
    itinerary: [
      {
        day: 1,
        title: '深圳集合 · 臺山喜運來溫泉度假村',
        route: ['深圳指定關口', '臺山《喜運來溫泉度假村》', '富硒溫泉「廣東第一泉」', '招牌荔枝柴燒雞晚宴'],
        routeEn: ['Shenzhen Border', 'Xiyunlai Hot Spring Resort', 'Selenium Hot Spring', 'Lychee-wood Roast Chicken Dinner'],
        image: '/images/jiangmen-1.webp',
        meals: {
          breakfast: '—',
          lunch: '招牌七彩撈雞 + 馳名飄香黃鱔飯',
          dinner: '招牌荔枝柴燒雞（每圍 2 只）'
        },
        hotel: '臺山《喜運來溫泉度假村》（1 號樓客房）',
        content: '早上於深圳指定關口集合，乘旅遊車前往臺山，午餐品嚐【招牌七彩撈雞 + 馳名飄香黃鱔飯】。餐後入住臺山《喜運來溫泉度假村》（1 號樓客房），無限任浸富硒溫泉（被譽為「廣東第一泉」，有超過 20 多個園林大溫泉），並尊享酒店恆溫泳池、親親魚療、納米汗蒸及特色「以色列鹽浴」（包體驗壹次）。晚上享用【招牌荔枝柴燒雞（每圍 2 只）】，餐後可繼續享受酒店各項溫泉設施。',
        note: '酒店設施開放時間以酒店當日公佈為準，如遇不可抗力因素導致不能使用，恕我社不另行通知及不作任何補償。',
        segments: [
          {
            kind: 'transport',
            period: '交通 · 上午',
            duration: '行駛時長：約2小時30分鐘',
            text: '深圳指定關口集合出發，乘旅遊車前往臺山'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【招牌七彩撈雞 + 馳名飄香黃鱔飯】'
          },
          {
            kind: 'hotel',
            period: '酒店 · 下午',
            name: '臺山《喜運來溫泉度假村》（1 號樓客房）',
            score: 4.7,
            type: '豪華型',
            images: ['/images/heyuan-hotel.webp'],
            desc: '無限任浸富硒溫泉（被譽為「廣東第一泉」），有超過 20 多個園林大溫泉；尊享酒店恆溫泳池、親親魚療、納米汗蒸及特色「以色列鹽浴」（包體驗壹次）。'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '富硒溫泉 · 親親魚療 · 以色列鹽浴',
            ticket: '已含體驗壹次',
            score: 4.7,
            images: ['/images/river-1.webp'],
            duration: '活動時長：約2小時',
            desc: '任浸富硒溫泉，並可享恆溫泳池、親親魚療、納米汗蒸及特色「以色列鹽浴」。'
          },
          {
            kind: 'meal',
            period: '晚餐 · 晚上',
            text: '享用【招牌荔枝柴燒雞（每圍 2 只）】，餐後可繼續享受酒店溫泉設施'
          }
        ]
      },
      {
        day: 2,
        title: '酒店自助早餐 · 繼續享受溫泉設施',
        route: ['臺山《喜運來溫泉度假村》', '富硒溫泉', '客家鹹香雞午宴'],
        routeEn: ['Xiyunlai Hot Spring Resort', 'Selenium Hot Spring', 'Hakka Salted-chicken Lunch'],
        image: '/images/jiangmen-2.webp',
        meals: {
          breakfast: '酒店自助早餐',
          lunch: '客家鹹香雞 + 春砂仁燜山泉吊水鯇魚',
          dinner: '敬請自理'
        },
        hotel: '臺山《喜運來溫泉度假村》',
        content: '於酒店享用自助早餐後，繼續享用酒店設施。午餐品嚐【客家鹹香雞 + 春砂仁燜山泉吊水鯇魚】，午後連住臺山《喜運來溫泉度假村》，無限任浸富硒溫泉，並尊享酒店恆溫泳池、親親魚療、納米汗蒸等設施。晚餐敬請自理，可自由品嚐地道美食。',
        note: '酒店設施開放時間以酒店當日公佈為準，如遇不可抗力因素導致不能使用，恕我社不另行通知及不作任何補償。',
        segments: [
          {
            kind: 'meal',
            period: '早餐 · 上午',
            text: '酒店自助早餐，餐後繼續享用酒店設施'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【客家鹹香雞 + 春砂仁燜山泉吊水鯇魚】'
          },
          {
            kind: 'hotel',
            period: '酒店 · 下午',
            name: '臺山《喜運來溫泉度假村》（連住）',
            score: 4.7,
            type: '豪華型',
            images: ['/images/heyuan-hotel.webp'],
            desc: '連住一晚，無限任浸富硒溫泉，尊享酒店恆溫泳池、親親魚療、納米汗蒸等設施。'
          },
          {
            kind: 'meal',
            period: '晚餐 · 晚上',
            text: '晚餐敬請自理，自由品嚐地道美食'
          }
        ]
      },
      {
        day: 3,
        title: '馳名臺山五味鵝 · 五邑海味乾貨市場 · 返程深圳',
        route: ['臺山《喜運來溫泉度假村》', '五邑海味乾貨市場', '深圳關口'],
        routeEn: ['Xiyunlai Hot Spring Resort', 'Wuyi Dried Seafood Market', 'Shenzhen Border'],
        image: '/images/river-1.webp',
        meals: {
          breakfast: '酒店自助早餐',
          lunch: '馳名臺山五味鵝',
          afternoonTea: '地道陳皮綠豆沙',
          dinner: '—'
        },
        hotel: '—',
        content: '於酒店享用自助早餐後，繼續享用酒店設施，約 12:00 離開。午餐品嚐【馳名臺山五味鵝】，隨後安排下午茶【地道陳皮綠豆沙】，並暢遊五邑最大海味乾貨市場，選購各式地道海味乾貨。遊畢乘旅遊車返回深圳關口送團，結束愉快旅程。',
        segments: [
          {
            kind: 'meal',
            period: '早餐 · 上午',
            text: '酒店自助早餐，餐後繼續享用酒店設施，約 12:00 離開'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【馳名臺山五味鵝】'
          },
          {
            kind: 'meal',
            period: '下午茶 · 下午',
            text: '地道陳皮綠豆沙'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '五邑最大海味乾貨市場',
            ticket: '無需門票',
            score: 4.5,
            images: ['/images/jiangmen-2.webp'],
            duration: '活動時長：約1小時',
            desc: '暢遊五邑最大海味乾貨市場，選購各式地道海味乾貨。'
          },
          {
            kind: 'transport',
            period: '交通 · 下午',
            text: '乘旅遊車返回深圳關口送團，結束愉快旅程'
          }
        ]
      }
    ],
    inclusions: [
      '行程所列之往返交通及當地旅遊車接送',
      '兩晚臺山《喜運來溫泉度假村》住宿（1 號樓客房，標準雙人房，兩人一房）',
      '行程所列膳食（招牌七彩撈雞、荔枝柴燒雞、客家鹹香雞、馳名臺山五味鵝、酒店自助早餐等）',
      '行程所列景點第一道門票（喜運來溫泉、以色列鹽浴體驗壹次）',
      '專業導遊及司機服務',
      '旅行社責任保險'
    ],
    exclusions: GD_EXCLUSIONS,
    notes: GD_NOTES,
    dates: seasonDates('2026-12-20', '2027-03-31', 459, 599)
  },
  // 惠州 2 天 · 羅浮山五星《嘉寶田森林溫泉度假酒店》；平日 HK$299／週末 HK$359
  CHZ307: {
    tags: ['溫泉', '純玩', '五星酒店'],
    highlights: [
      '純玩團 · 不設旅遊購物點',
      '入住羅浮山五星《嘉寶田森林溫泉度假酒店》',
      '任浸五十多個主題養生溫泉',
      '品嚐【羅浮山馳名土窯雞】',
      '打卡景點：明清古村落'
    ],
    meetingPoint: '09:00 深圳灣口岸 / 10:00 福田口岸（11 號門外）',
    gallery: ['/images/huizhou-1.webp', '/images/huizhou-2.webp', '/images/huizhou-3.webp', '/images/river-1.webp'],
    overview: {
      image: '/images/river-1.webp',
      features: [
        {
          icon: 'i-lucide-sparkles',
          title: '純玩享受 · 不設購物點',
          points: [
            '純玩團！不設旅遊購物點',
            '不設自費門票，真正享受旅遊樂趣',
            '此團不設香港領隊隨團出發'
          ]
        },
        {
          icon: 'i-lucide-bed-double',
          title: '尊貴入住 · 嘉寶田森林溫泉度假酒店',
          points: [
            '羅浮山五星標準酒店，藏身羅浮山天然氧吧',
            '任浸五十多個主題養生溫泉',
            '露天溫泉水含氟、偏矽酸、氫等醫療熱礦成分',
            '欖球、乒乓球、麻將、KTV 任玩（數量有限，先到先得）'
          ]
        },
        {
          icon: 'i-lucide-utensils',
          title: '品嚐美食 · 招牌佳餚',
          points: [
            '午餐：溫泉滋味宴',
            '晚餐：溫泉養生宴',
            '第二天午餐：羅浮山馳名土窯雞',
            '特別安排：暖心宵夜'
          ]
        },
        {
          icon: 'i-lucide-map-pin',
          title: '打卡景點 · 慢活溫泉',
          points: [
            '明清古村落',
            '遠離市區喧囂，慢活歎溫泉、養生放鬆'
          ]
        }
      ]
    },
    itinerary: [
      {
        day: 1,
        title: '深圳集合 · 羅浮山嘉寶田森林溫泉度假酒店',
        route: ['深圳指定口岸', '惠州', '嘉寶田森林溫泉度假酒店', '溫泉養生宴'],
        routeEn: ['Shenzhen Border', 'Huizhou', 'Jiabaotian Forest Hot Spring Resort', 'Hot Spring Wellness Banquet'],
        image: '/images/huizhou-1.webp',
        meals: {
          breakfast: '—',
          lunch: '溫泉滋味宴',
          dinner: '溫泉養生宴'
        },
        hotel: '惠州《嘉寶田森林溫泉度假酒店》',
        content: '早上於深圳指定口岸集合出發，乘旅遊車前往惠州，午餐品嚐【溫泉滋味宴】。餐後入住羅浮山五星《嘉寶田森林溫泉度假酒店》，無限次任浸超 50 個露天溫泉（溫泉水含氟、偏矽酸、氫等醫療熱礦成分），並可任玩欖球、乒乓球（數量有限，先到先得）。晚上享用【溫泉養生宴】，餐後可任打麻將、歡唱 KTV（數量有限，先到先得），酒店更特別安排暖心宵夜。',
        note: '酒店部分設備設施收費情況及開放時間、溫泉池開放數量以酒店當日公佈為準，恕我社不另行通知。',
        segments: [
          {
            kind: 'transport',
            period: '交通 · 上午',
            duration: '行駛時長：約2小時',
            text: '深圳指定口岸集合出發，乘旅遊車前往惠州'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【溫泉滋味宴】'
          },
          {
            kind: 'hotel',
            period: '酒店 · 下午',
            name: '惠州《嘉寶田森林溫泉度假酒店》',
            score: 4.8,
            type: '五星標準',
            images: ['/images/huizhou-1.webp'],
            desc: '藏身羅浮山天然氧吧，任浸五十多個主題養生溫泉，溫泉水含氟、偏矽酸、氫等醫療熱礦成分；設欖球、乒乓球、麻將、KTV 等（數量有限，先到先得）。'
          },
          {
            kind: 'meal',
            period: '晚餐 · 晚上',
            text: '享用【溫泉養生宴】，餐後可任打麻將、歡唱 KTV（數量有限，先到先得）'
          },
          {
            kind: 'meal',
            period: '宵夜 · 晚上',
            text: '特別安排：暖心宵夜'
          }
        ]
      },
      {
        day: 2,
        title: '羅浮山馳名土窯雞 · 明清古村落 · 返程深圳',
        route: ['嘉寶田森林溫泉度假酒店', '明清古村落', '深圳關口'],
        routeEn: ['Jiabaotian Forest Hot Spring Resort', 'Ming-Qing Ancient Village', 'Shenzhen Border'],
        image: '/images/huizhou-2.webp',
        meals: {
          breakfast: '酒店自助早餐',
          lunch: '羅浮山馳名土窯雞',
          dinner: '—'
        },
        hotel: '—',
        content: '於酒店享用自助早餐後，繼續享用酒店設施。午餐品嚐【羅浮山馳名土窯雞】，隨後前往明清古村落打卡，感受嶺南古村風貌。遊畢乘旅遊車返回深圳關口送團，結束愉快旅程。',
        segments: [
          {
            kind: 'meal',
            period: '早餐 · 上午',
            text: '酒店自助早餐，餐後繼續享用酒店設施'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【羅浮山馳名土窯雞】'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '明清古村落',
            ticket: '無需門票',
            score: 4.5,
            images: ['/images/huizhou-2.webp'],
            duration: '活動時長：約1小時',
            desc: '打卡明清古村落，感受嶺南古村風貌。'
          },
          {
            kind: 'transport',
            period: '交通 · 下午',
            text: '乘旅遊車返回深圳關口送團，結束愉快旅程'
          }
        ]
      }
    ],
    inclusions: [
      '行程所列之往返交通及當地旅遊車接送',
      '惠州《嘉寶田森林溫泉度假酒店》住宿（標準雙人房，兩人一房）',
      '行程所列膳食（溫泉滋味宴、溫泉養生宴、羅浮山馳名土窯雞、酒店自助早餐及暖心宵夜）',
      '行程所列景點第一道門票',
      '專業導遊及司機服務',
      '旅行社責任保險'
    ],
    exclusions: GD_EXCLUSIONS,
    notes: GD_NOTES,
    dates: seasonDates('2026-12-20', '2027-03-31', 299, 359)
  },
  // 惠州 2 天 · 南昆山《福棧溫泉度假酒店》(獨立露臺泡池房)；平日 HK$399
  CHZ296: {
    tags: ['溫泉', '純玩', '美食'],
    highlights: [
      '純玩團 · 不設旅遊購物點',
      '入住南昆山《福棧溫泉度假酒店》(獨立露臺泡池房)',
      '品嚐【東江鹽焗雞 + 三杯鴨】【韓式海鮮烤肉自助】',
      '細意安排：祝家巷'
    ],
    meetingPoint: '09:30 深圳灣口岸 / 10:30 福田口岸（11 號門外）',
    gallery: ['/images/huizhou-3.webp', '/images/huizhou-2.webp', '/images/huizhou-1.webp', '/images/river-1.webp'],
    overview: {
      image: '/images/river-1.webp',
      features: [
        {
          icon: 'i-lucide-sparkles',
          title: '純玩享受 · 不設購物點',
          points: [
            '純玩團！不設旅遊購物點',
            '不設自費門票，真正享受旅遊樂趣',
            '此團不設香港領隊隨團出發'
          ]
        },
        {
          icon: 'i-lucide-bed-double',
          title: '尊貴入住 · 福棧溫泉度假酒店',
          points: [
            '南昆山《福棧溫泉度假酒店》(2026 年 7 月營業)',
            '獨立露臺泡池房，包兩池溫泉水',
            '尊享酒店健身房、棋牌室、花園泳池等設備設施'
          ]
        },
        {
          icon: 'i-lucide-utensils',
          title: '品嚐美食 · 招牌佳餚',
          points: [
            '午餐：東江鹽焗雞 + 三杯鴨',
            '晚餐：客家紅棗枸杞養生鬍鬚雞',
            '第二天午餐：韓式海鮮烤肉自助（過百款無限暢吃）'
          ]
        },
        {
          icon: 'i-lucide-map-pin',
          title: '細意安排 · 祝家巷',
          points: [
            '惠州西湖',
            '祝家巷'
          ]
        }
      ]
    },
    itinerary: [
      {
        day: 1,
        title: '深圳集合 · 惠州西湖 · 福棧溫泉度假酒店',
        route: ['深圳指定口岸', '惠州西湖', '福棧溫泉度假酒店', '客家養生鬍鬚雞晚宴'],
        routeEn: ['Shenzhen Border', 'Huizhou West Lake', 'Fuzhan Hot Spring Resort', 'Hakka Herbal Chicken Dinner'],
        image: '/images/huizhou-3.webp',
        meals: {
          breakfast: '—',
          lunch: '東江鹽焗雞 + 三杯鴨',
          dinner: '客家紅棗枸杞養生鬍鬚雞'
        },
        hotel: '南昆山《福棧溫泉度假酒店》(獨立露臺泡池房，包兩池水)',
        content: '早上於深圳指定口岸集合，乘旅遊車前往惠州，午餐品嚐【東江鹽焗雞 + 三杯鴨】。餐後遊覽【惠州西湖】，隨後入住南昆山《福棧溫泉度假酒店》（2026 年 7 月營業，獨立露臺泡池房，包兩池水），尊享酒店健身房、棋牌室、花園泳池等設備設施。晚上享用【客家紅棗枸杞養生鬍鬚雞】。',
        note: '酒店部分設備設施收費情況及開放時間以酒店當日公佈為準；泳池因季節天氣原因預計會在 10 月份之後關閉，恕我社不另行通知。',
        segments: [
          {
            kind: 'transport',
            period: '交通 · 上午',
            duration: '行駛時長：約2小時',
            text: '深圳指定口岸集合出發，乘旅遊車前往惠州'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【東江鹽焗雞 + 三杯鴨】'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '惠州西湖',
            ticket: '無需門票',
            score: 4.6,
            images: ['/images/huizhou-2.webp'],
            duration: '活動時長：約1小時',
            desc: '遊覽惠州西湖，欣賞湖光山色。'
          },
          {
            kind: 'hotel',
            period: '酒店 · 下午',
            name: '南昆山《福棧溫泉度假酒店》(獨立露臺泡池房)',
            score: 4.7,
            type: '豪華型',
            images: ['/images/huizhou-3.webp'],
            desc: '獨立露臺泡池房，包兩池溫泉水；尊享酒店健身房、棋牌室、花園泳池等設備設施。'
          },
          {
            kind: 'meal',
            period: '晚餐 · 晚上',
            text: '享用【客家紅棗枸杞養生鬍鬚雞】'
          }
        ]
      },
      {
        day: 2,
        title: '韓式海鮮烤肉自助 · 祝家巷 · 返程深圳',
        route: ['福棧溫泉度假酒店', '祝家巷', '深圳關口'],
        routeEn: ['Fuzhan Hot Spring Resort', 'Zhujia Lane', 'Shenzhen Border'],
        image: '/images/huizhou-1.webp',
        meals: {
          breakfast: '酒店自助早餐',
          lunch: '韓式海鮮烤肉自助',
          dinner: '—'
        },
        hotel: '—',
        content: '於酒店享用自助早餐後，繼續享用酒店設備設施，約 11:00 離開。午餐享用【韓式海鮮烤肉自助】，過百款烤肉、海鮮、飲品等無限暢飲暢吃。餐後細意安排遊覽【祝家巷】。遊畢乘旅遊車返回深圳關口送團，結束愉快旅程。',
        segments: [
          {
            kind: 'meal',
            period: '早餐 · 上午',
            text: '酒店自助早餐，餐後繼續享用酒店設備設施，約 11:00 離開'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '享用【韓式海鮮烤肉自助】（過百款烤肉、海鮮、飲品等無限暢飲暢吃）'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '祝家巷',
            ticket: '無需門票',
            score: 4.5,
            images: ['/images/huizhou-1.webp'],
            duration: '活動時長：約1小時',
            desc: '細意安排遊覽祝家巷，感受地道街巷風情。'
          },
          {
            kind: 'transport',
            period: '交通 · 下午',
            text: '乘旅遊車返回深圳關口送團，結束愉快旅程'
          }
        ]
      }
    ],
    inclusions: [
      '行程所列之往返交通及當地旅遊車接送',
      '南昆山《福棧溫泉度假酒店》住宿（獨立露臺泡池房，包兩池水）',
      '行程所列膳食（東江鹽焗雞、三杯鴨、韓式海鮮烤肉自助、酒店自助早餐等）',
      '行程所列景點第一道門票（惠州西湖、祝家巷）',
      '專業導遊及司機服務',
      '旅行社責任保險'
    ],
    exclusions: GD_EXCLUSIONS,
    notes: GD_NOTES,
    dates: seasonDates('2026-12-20', '2027-03-31', 399, 399)
  },
  // 清遠 3 天 · 兩晚連住《聚龍灣天然溫泉度假村》；平日 HK$499／週末 HK$599
  CQY179P: {
    tags: ['溫泉', '純玩'],
    highlights: [
      '純玩團 · 不設旅遊購物點',
      '兩晚連住清遠《聚龍灣天然溫泉度假村》新裝修客房',
      '充裕時間任浸 60 多個稀有「氡」元素溫泉池',
      '加 HK$400/間可升級入住主樓獨立泡池房（每晚包 2 池水）',
      '6 人或 8 人報名可安排別墅房（別墅房帶自動麻將）'
    ],
    meetingPoint: '08:15 福田口岸（11 號門外）/ 09:15 深圳灣口岸',
    gallery: ['/images/qingyuan-1.webp', '/images/river-1.webp', '/images/heyuan-detail-2.webp', '/images/heyuan-detail-3.webp'],
    overview: {
      image: '/images/river-1.webp',
      features: [
        {
          icon: 'i-lucide-sparkles',
          title: '純玩享受 · 不設購物點',
          points: [
            '純玩團！不設旅遊購物點',
            '不設自費門票，真正享受旅遊樂趣',
            '此團不設香港領隊隨團出發'
          ]
        },
        {
          icon: 'i-lucide-waves',
          title: '尊貴入住 · 聚龍灣天然溫泉度假村',
          points: [
            '兩晚連住，全新裝修客房',
            '充裕時間任浸 60 多個稀有「氡」元素溫泉池',
            '溫泉觀景臺、室外泳池',
            '加 HK$400/間可升級入住主樓獨立泡池房（每晚包 2 池水）',
            '6 人或 8 人報名可安排別墅房（別墅房帶自動麻將）'
          ]
        },
        {
          icon: 'i-lucide-utensils',
          title: '品嚐美食 · 酒店饗宴',
          points: [
            '午餐：溫泉滋味宴',
            '晚餐：酒店自助晚餐',
            '第三天午餐：鳳城一桌菜'
          ]
        },
        {
          icon: 'i-lucide-map-pin',
          title: '打卡景點 · 溫泉觀景臺',
          points: [
            '任浸 60 多個稀有「氡」元素溫泉池',
            '溫泉觀景臺、室外泳池'
          ]
        }
      ]
    },
    itinerary: [
      {
        day: 1,
        title: '深圳集合 · 清遠聚龍灣天然溫泉度假村',
        route: ['深圳指定口岸', '清遠', '聚龍灣天然溫泉度假村', '酒店自助晚餐'],
        routeEn: ['Shenzhen Border', 'Qingyuan', 'Julongwan Hot Spring Resort', 'Hotel Buffet Dinner'],
        image: '/images/qingyuan-1.webp',
        meals: {
          breakfast: '—',
          lunch: '溫泉滋味宴',
          dinner: '酒店自助晚餐'
        },
        hotel: '清遠《聚龍灣天然溫泉度假村》（新裝修客房）',
        content: '早上於深圳指定口岸集合，乘旅遊車前往清遠，午餐品嚐【溫泉滋味宴】。餐後提前入住清遠《聚龍灣天然溫泉度假村》（新裝修客房），充裕時間任浸 60 多個稀有「氡」元素溫泉池，並可前往溫泉觀景臺及室外泳池。晚上享用【酒店自助晚餐】。',
        note: '酒店設施開放時間及部分收費項目以酒店當日公佈為準。如遇不可抗力因素導致不能使用，恕我社不另行通知及不作任何補償。',
        segments: [
          {
            kind: 'transport',
            period: '交通 · 上午',
            duration: '行駛時長：約2小時30分鐘',
            text: '深圳指定口岸集合出發，乘旅遊車前往清遠'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【溫泉滋味宴】'
          },
          {
            kind: 'hotel',
            period: '酒店 · 下午',
            name: '清遠《聚龍灣天然溫泉度假村》',
            score: 4.8,
            type: '豪華型',
            images: ['/images/qingyuan-1.webp'],
            desc: '兩晚連住新裝修客房，充裕時間任浸 60 多個稀有「氡」元素溫泉池，並設溫泉觀景臺及室外泳池；可加 HK$400/間升級主樓獨立泡池房（每晚包 2 池水）。'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '溫泉觀景臺 · 室外泳池',
            ticket: '已含',
            score: 4.7,
            images: ['/images/river-1.webp'],
            duration: '活動時長：約2小時',
            desc: '前往溫泉觀景臺及室外泳池，享受悠閒溫泉時光。'
          },
          {
            kind: 'meal',
            period: '晚餐 · 晚上',
            text: '享用【酒店自助晚餐】'
          }
        ]
      },
      {
        day: 2,
        title: '連住清遠聚龍灣 · 任浸稀有「氡」元素溫泉',
        route: ['聚龍灣天然溫泉度假村', '稀有氡元素溫泉', '室外泳池'],
        routeEn: ['Julongwan Hot Spring Resort', 'Radon Hot Spring', 'Outdoor Pool'],
        image: '/images/river-1.webp',
        meals: {
          breakfast: '酒店自助早餐',
          lunch: '敬請自理',
          dinner: '酒店自助晚餐'
        },
        hotel: '清遠《聚龍灣天然溫泉度假村》（連住）',
        content: '於酒店享用自助早餐後，繼續享用酒店設備設施。午餐敬請自理，午後連住清遠《聚龍灣天然溫泉度假村》，充裕時間任浸 60 多個稀有「氡」元素溫泉池，並可前往溫泉觀景臺及室外泳池。晚上享用【酒店自助晚餐】。',
        note: '酒店設施開放時間及部分收費項目以酒店當日公佈為準。如遇不可抗力因素導致不能使用，恕我社不另行通知及不作任何補償。',
        segments: [
          {
            kind: 'meal',
            period: '早餐 · 上午',
            text: '酒店自助早餐，餐後繼續享用酒店設備設施'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '午餐敬請自理'
          },
          {
            kind: 'hotel',
            period: '酒店 · 下午',
            name: '清遠《聚龍灣天然溫泉度假村》（連住）',
            score: 4.8,
            type: '豪華型',
            images: ['/images/qingyuan-1.webp'],
            desc: '連住一晚，充裕時間任浸 60 多個稀有「氡」元素溫泉池，並設溫泉觀景臺及室外泳池。'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '溫泉觀景臺 · 室外泳池',
            ticket: '已含',
            score: 4.7,
            images: ['/images/river-1.webp'],
            duration: '活動時長：約2小時',
            desc: '前往溫泉觀景臺及室外泳池，享受悠閒溫泉時光。'
          },
          {
            kind: 'meal',
            period: '晚餐 · 晚上',
            text: '享用【酒店自助晚餐】'
          }
        ]
      },
      {
        day: 3,
        title: '鳳城一桌菜 · 返程深圳',
        route: ['聚龍灣天然溫泉度假村', '鳳城', '深圳關口'],
        routeEn: ['Julongwan Hot Spring Resort', 'Fengcheng', 'Shenzhen Border'],
        image: '/images/heyuan-detail-2.webp',
        meals: {
          breakfast: '酒店自助早餐',
          lunch: '鳳城一桌菜',
          dinner: '—'
        },
        hotel: '—',
        content: '於酒店享用自助早餐後，繼續享用酒店設備設施，約 12:00 離開。午餐品嚐【鳳城一桌菜】，遊畢乘旅遊車返回深圳關口送團，結束愉快旅程。',
        segments: [
          {
            kind: 'meal',
            period: '早餐 · 上午',
            text: '酒店自助早餐，餐後繼續享用酒店設備設施，約 12:00 離開'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【鳳城一桌菜】'
          },
          {
            kind: 'transport',
            period: '交通 · 下午',
            text: '乘旅遊車返回深圳關口送團，結束愉快旅程'
          }
        ]
      }
    ],
    inclusions: [
      '行程所列之往返交通及當地旅遊車接送',
      '兩晚清遠《聚龍灣天然溫泉度假村》住宿（新裝修客房，標準雙人房，兩人一房）',
      '行程所列膳食（溫泉滋味宴、酒店自助晚餐、鳳城一桌菜、酒店自助早餐等）',
      '行程所列溫泉及酒店設施',
      '專業導遊及司機服務',
      '旅行社責任保險'
    ],
    exclusions: GD_EXCLUSIONS,
    notes: GD_NOTES,
    dates: seasonDates('2026-12-20', '2027-03-31', 499, 599)
  },
  // 江門 2 天 · 賞紫花風鈴木花海 · 《智選假日酒店》；平日 HK$299
  CJM041: {
    tags: ['賞花', '純玩', '美食'],
    highlights: [
      '純玩團 · 不設旅遊購物點',
      '入住江門《智選假日酒店》或同級',
      '賞紫花風鈴木花海（重本包門票）',
      '打卡孫文西路步行街'
    ],
    meetingPoint: '09:00 福田口岸（11 號門外）/ 10:00 深圳灣口岸',
    gallery: ['/images/jiangmen-2.webp', '/images/jiangmen-1.webp', '/images/river-1.webp'],
    overview: {
      image: '/images/river-1.webp',
      features: [
        {
          icon: 'i-lucide-sparkles',
          title: '純玩享受 · 不設購物點',
          points: [
            '純玩團！不設旅遊購物點',
            '不設自費門票，真正享受旅遊樂趣',
            '此團不設香港領隊隨團出發'
          ]
        },
        {
          icon: 'i-lucide-bed-double',
          title: '尊貴入住 · 江門智選假日酒店',
          points: [
            '江門《智選假日酒店》或同級',
            '舒適客房，輕鬆出行'
          ]
        },
        {
          icon: 'i-lucide-utensils',
          title: '品嚐美食 · 招牌佳餚',
          points: [
            '午餐：七彩撈起富貴雞',
            '晚餐：招牌陳皮老鴨湯 + 陳皮扒大鴨',
            '第二天午餐：馳名紅燒石岐乳鴿',
            '下午茶：地道陳皮綠豆沙'
          ]
        },
        {
          icon: 'i-lucide-flower-2',
          title: '暢遊景點 · 賞花打卡',
          points: [
            '紫花風鈴木花海（重本包門票）',
            '孫文西路步行街',
            '世紀工程「深中通道」',
            '彩虹綠洲公園'
          ]
        }
      ]
    },
    itinerary: [
      {
        day: 1,
        title: '深中通道 · 紫花風鈴木花海 · 江門智選假日酒店',
        route: ['深圳指定口岸', '世紀工程「深中通道」', '紫花風鈴木花海', '江門《智選假日酒店》'],
        routeEn: ['Shenzhen Border', 'Shenzhen-Zhongshan Link', 'Purple Bellflower Blossoms', 'Jiangmen Holiday Inn Express'],
        image: '/images/jiangmen-2.webp',
        meals: {
          breakfast: '—',
          lunch: '七彩撈起富貴雞',
          afternoonTea: '地道陳皮綠豆沙',
          dinner: '招牌陳皮老鴨湯 + 陳皮扒大鴨'
        },
        hotel: '江門《智選假日酒店》或同級',
        content: '早上於深圳指定口岸集合，乘旅遊車經世紀工程「深中通道」前往江門，午餐品嚐【七彩撈起富貴雞】。餐後暢遊【紫花風鈴木花海】（重本包門票），並安排下午茶【地道陳皮綠豆沙】。晚上享用【招牌陳皮老鴨湯 + 陳皮扒大鴨】，餐後入住江門《智選假日酒店》或同級。',
        note: '紫花風鈴木每年 12 月至次年 1 月為最佳觀賞期，如天氣等不可抗力因素影響或花期已過，恕我社不另行通知及不作任何補償；如花期已過將改為遊覽東湖公園，逢 3 月至 4 月上旬為禾雀花最佳觀賞期。',
        segments: [
          {
            kind: 'transport',
            period: '交通 · 上午',
            duration: '行駛時長：約2小時30分鐘',
            text: '深圳指定口岸集合出發，經世紀工程「深中通道」前往江門'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【七彩撈起富貴雞】'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '紫花風鈴木花海',
            ticket: '已含門票（重本包）',
            score: 4.7,
            images: ['/images/jiangmen-2.webp'],
            duration: '活動時長：約1小時30分鐘',
            desc: '暢遊紫花風鈴木花海，每年 12 月至次年 1 月為最佳觀賞期。'
          },
          {
            kind: 'meal',
            period: '下午茶 · 下午',
            text: '地道陳皮綠豆沙'
          },
          {
            kind: 'meal',
            period: '晚餐 · 晚上',
            text: '享用【招牌陳皮老鴨湯 + 陳皮扒大鴨】'
          },
          {
            kind: 'hotel',
            period: '酒店 · 晚上',
            name: '江門《智選假日酒店》',
            score: 4.6,
            type: '舒適型',
            images: ['/images/jiangmen-1.webp'],
            desc: '入住江門《智選假日酒店》或同級。'
          }
        ]
      },
      {
        day: 2,
        title: '彩虹綠洲公園 · 馳名紅燒石岐乳鴿 · 孫文西路步行街',
        route: ['江門《智選假日酒店》', '彩虹綠洲公園', '孫文西路步行街', '深圳口岸'],
        routeEn: ['Jiangmen Holiday Inn Express', 'Rainbow Oasis Park', 'Sunwen West Road Pedestrian Street', 'Shenzhen Border'],
        image: '/images/jiangmen-1.webp',
        meals: {
          breakfast: '酒店自助早餐',
          lunch: '馳名紅燒石岐乳鴿',
          dinner: '—'
        },
        hotel: '—',
        content: '於酒店享用自助早餐後，前往【彩虹綠洲公園】遊覽。午餐品嚐【馳名紅燒石岐乳鴿】，隨後打卡【孫文西路步行街】，感受僑鄉騎樓風情。遊畢乘旅遊車返回深圳口岸送團，結束愉快旅程。',
        segments: [
          {
            kind: 'meal',
            period: '早餐 · 上午',
            text: '酒店自助早餐'
          },
          {
            kind: 'sight',
            period: '景點 · 上午',
            name: '彩虹綠洲公園',
            ticket: '無需門票',
            score: 4.5,
            images: ['/images/jiangmen-1.webp'],
            duration: '活動時長：約1小時',
            desc: '遊覽彩虹綠洲公園，享受悠閒時光。'
          },
          {
            kind: 'meal',
            period: '午餐 · 下午',
            text: '品嚐【馳名紅燒石岐乳鴿】'
          },
          {
            kind: 'sight',
            period: '景點 · 下午',
            name: '孫文西路步行街',
            ticket: '無需門票',
            score: 4.6,
            images: ['/images/jiangmen-2.webp'],
            duration: '活動時長：約1小時',
            desc: '打卡孫文西路步行街，感受僑鄉騎樓風情。'
          },
          {
            kind: 'transport',
            period: '交通 · 下午',
            text: '乘旅遊車返回深圳口岸送團，結束愉快旅程'
          }
        ]
      }
    ],
    inclusions: [
      '行程所列之往返交通及當地旅遊車接送',
      '江門《智選假日酒店》住宿（標準雙人房，兩人一房）',
      '行程所列膳食（七彩撈起富貴雞、招牌陳皮老鴨湯、陳皮扒大鴨、紅燒石岐乳鴿、酒店自助早餐及下午茶）',
      '行程所列景點第一道門票（紫花風鈴木花海，重本包門票）',
      '專業導遊及司機服務',
      '旅行社責任保險'
    ],
    exclusions: GD_EXCLUSIONS,
    notes: GD_NOTES,
    dates: seasonDates('2026-12-20', '2027-03-31', 299, 299)
  }
}

export function getTourById(id: string): TourDetail | undefined {
  const matched = tours.find(t => t.id === id)
  const catalogItem = matched ? undefined : catalogTours.find(t => t.id === id)
  const tour = matched ?? (catalogItem ? catalogToTour(catalogItem) : undefined)
  if (!tour) return undefined

  const categoryName = categories.find(c => c.id === tour.category)?.name ?? '旅行團'
  const destination = resolveDestination(tour.title, catalogItem?.destination ?? categoryName)
  const dayCount = Number(tour.duration.match(/\d+/)?.[0]) || 4

  const highlights = tour.highlight.split(/\s+/).filter(Boolean)
  const spots = highlights.filter(text => text.length >= 2)
  const hotel = '當地精選酒店'

  const gallery = [
    tour.image,
    '/images/heyuan-detail-1.webp',
    '/images/heyuan-detail-2.webp',
    '/images/heyuan-detail-3.webp'
  ]

  // 依賣點輪替取出當日景點，避免所有產品都用同一份固定行程
  const pickSpots = (start: number, count: number): string[] => {
    if (!spots.length) return [`${destination}精選景點`]
    const picked: string[] = []
    for (let i = 0; i < count; i++) picked.push(spots[(start + i) % spots.length]!)
    return picked
  }

  const itinerary: ItineraryDay[] = []
  if (dayCount <= 1) {
    const daySpots = pickSpots(0, 2)
    itinerary.push({
      day: 1,
      title: daySpots[0] ?? '精選一日遊',
      route: ['香港', ...daySpots],
      routeEn: ['Hong Kong', ...daySpots.map(toEnglish)],
      image: gallery[0]!,
      meals: { breakfast: '—', lunch: '當地特色午餐', dinner: '—' },
      hotel: '—',
      content: `早上於指定地點集合，由專業領隊帶領展開「${tour.title}」行程，暢遊區內精選景點，傍晚乘車返回香港。`
    })
  } else {
    itinerary.push({
      day: 1,
      title: `${destination} 開啟旅程`,
      route: ['香港', destination],
      routeEn: ['Hong Kong', toEnglish(destination)],
      image: gallery[0]!,
      meals: { breakfast: '—', lunch: '自理', dinner: '當地風味晚餐' },
      hotel,
      content: `是日由專業領隊陪同下，乘搭航班或交通工具前往${destination}，抵達後由專車接送往酒店辦理入住，稍作休息並享用晚餐。`
    })
    for (let day = 2; day < dayCount; day++) {
      const daySpots = pickSpots(day - 2, 2)
      itinerary.push({
        day,
        title: daySpots[0] ?? `${destination} 精選行程`,
        route: daySpots,
        routeEn: daySpots.map(toEnglish),
        image: gallery[day % gallery.length]!,
        meals: { breakfast: '酒店自助早餐', lunch: '當地特色午餐', dinner: '當地風味晚餐' },
        hotel,
        content: `酒店享用早餐後，前往${daySpots.map(s => `「${s}」`).join('、')}遊覽，由當地導遊沿途講解景點歷史與文化，並安排地道特色餐膳，晚上返回酒店休息。`,
        note: day === 2 ? '個別出發日期可升級入住當地五星酒店，名額有限，詳情請向客服查詢。' : undefined
      })
    }
    itinerary.push({
      day: dayCount,
      title: '滿載而歸 · 返回香港',
      route: [destination, '香港'],
      routeEn: [toEnglish(destination), 'Hong Kong'],
      image: gallery[dayCount % gallery.length]!,
      meals: { breakfast: '酒店自助早餐', lunch: '自理', dinner: '航機上' },
      hotel: '—',
      content: '享用酒店早餐後，於指定時間集合，由專車送往機場乘搭航班返回香港，結束愉快旅程。'
    })
  }

  // 行程概覽：全寬大圖 + 兩組圖文特性卡
  const overviewPoints = (spots.length >= 2 ? spots : highlights).slice(0, 5)
  const overview: TourOverview = {
    image: tour.image,
    features: [
      {
        icon: 'i-lucide-sparkles',
        title: '行程亮點 · 深度體驗',
        points: overviewPoints.length ? overviewPoints : [`暢遊${destination}精選景點`]
      },
      {
        icon: 'i-lucide-shield-check',
        title: '貼心安排 · 尊享隨行',
        points: [
          '全程不設自費加遊項目，行程透明',
          '專業領隊及當地導遊全程隨行',
          '入住當地精選酒店，舒適休息',
          '精選地道餐膳，細味當地風味'
        ]
      }
    ]
  }

  // 客人評價：依產品評分推導，內容為示範數據
  const baseScore = tour.rating
  const clampScore = (n: number) => Number(Math.min(5, Math.max(4.4, n)).toFixed(1))
  const reviewSummary: ReviewScoreItem[] = [
    { label: '行程安排', score: clampScore(baseScore - 0.1) },
    { label: '膳食安排', score: clampScore(baseScore - 0.2) },
    { label: '住宿安排', score: clampScore(baseScore - 0.1) },
    { label: '用車安排', score: clampScore(baseScore + 0.1) },
    { label: '導遊安排', score: clampScore(baseScore + 0.1) },
    { label: '領隊安排', score: clampScore(baseScore + 0.1) }
  ]
  const perfectScores: ReviewScoreItem[] = reviewSummary.map(item => ({ label: item.label, score: 5 }))
  const reviewSeeds = [
    { name: 'M0***21', date: '2026-12-16', tag: '親子遊', code: '261216' },
    { name: 'R0***77', date: '2026-10-21', tag: '情侶夫妻', code: '261017' },
    { name: 'M0***70', date: '2026-09-16', tag: '朋友同行', code: '260916' }
  ]
  const reviewTexts = [
    `本人日前參加了「${tour.title}」，整體行程編排順暢，領隊細心講解每個景點的背景，沿途照顧周到，令旅程玩得安心又盡興，特此致謝。`,
    `已經多次參加旅遊360 的旅行團，${destination}的行程安排得井然有序，膳食與住宿都在水準之上，導遊講解生動，整體值得推薦。`,
    `「${tour.title}」性價比很高，景點豐富之餘不會太趕，領隊主動關心團友需要，全程氣氛融洽，是一次愉快的旅遊體驗。`
  ]
  const reviews: TourReviews = {
    score: Number(baseScore.toFixed(1)),
    total: 60 + (tour.sold % 300),
    goodRate: Math.min(99, Math.round(88 + (baseScore - 4) * 12)),
    summary: reviewSummary,
    list: reviewSeeds.map((seed, i) => ({
      name: seed.name,
      date: seed.date,
      tag: seed.tag,
      score: 5,
      routeCode: `${tour.code}-${seed.code}`,
      content: reviewTexts[i]!,
      images: gallery.slice(1, 5),
      scores: perfectScores
    }))
  }

  const meetingPoint = tour.category === 'guangdong'
    ? '指定口岸集合（詳細集合時間及地點見《出團通知書》）'
    : '香港國際機場集合（詳細集合時間及地點見《出團通知書》）'

  const datePlan = [
    { date: '2026-12-20', extra: 0, available: true },
    { date: '2026-12-22', extra: 0, available: true },
    { date: '2026-12-25', extra: 200, available: true },
    { date: '2026-12-27', extra: 200, available: false },
    { date: '2026-12-29', extra: 0, available: true },
    { date: '2027-01-01', extra: 300, available: true }
  ]

  return {
    ...tour,
    gallery,
    highlights,
    meetingPoint,
    overview,
    itinerary,
    inclusions: [
      '行程所列之往返交通及當地旅遊車',
      '行程所列酒店住宿（標準雙人房，兩人一房）',
      '行程所列膳食',
      '行程所列景點第一道門票',
      '專業領隊及當地導遊服務',
      '旅行社責任保險'
    ],
    exclusions: [
      '證件及簽證費用',
      '領隊及導遊服務費（小費）',
      '行程表外之自選活動費用',
      '酒店房內消費及洗衣服務',
      '個人旅遊保險',
      '行李超重費用'
    ],
    notes: [
      '以上行程僅供參考，實際安排以出發前《出團通知書》為準',
      '團費以兩人一房計算，單人報名需補房差',
      '價格及出發日期可能因季節調整，請以報名時為準',
      '出發前 3 至 5 個工作天會透過電郵及 WhatsApp 發送《出團通知書》',
      '建議出發前自行購買個人旅遊保險以保障權益'
    ],
    reviews,
    dates: datePlan.map(d => ({ date: d.date, price: tour.price + d.extra, available: d.available })),
    ...(DETAIL_OVERRIDES[id] ?? {})
  }
}
