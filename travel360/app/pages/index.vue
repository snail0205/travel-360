<template>
  <div class="home">
    <!-- 左側快捷邊欄（僅首頁；後台編輯器畫布內不顯示） -->
    <SideNav v-if="!embedded" />

    <!-- 首頁唯一 H1（視覺上由海報承載，供 SEO / 無障礙讀屏；方案 §15.4 勘誤） -->
    <h1 class="sr-only">旅遊360 灃順集團 — 香港專業旅行社：各地旅行團、高鐵團、廣東短線、景點門票及簽證服務</h1>

    <!-- ===== 後台編輯器畫布：由父頁面（編輯器草稿）解析後推來的區塊即時渲染 ===== -->
    <EditorSectionCanvas
      v-if="embedded && hasBlocks"
      :blocks="canvasBlocks"
      @reorder-sections="reorderSections"
      @reorder-tour-items="reorderTourItems"
      @delete-section="deleteSection"
    />
    <template v-else-if="embedded"><!-- 等待父頁面推送首屏草稿 --></template>

    <!-- ===== CMS 首頁裝修：按後台設定的區塊與順序渲染 ===== -->
    <CmsSections v-else-if="cmsConfigured" :blocks="cmsBlocks" />

    <!-- ===== 內建預設首頁（後台尚未設定裝修時）===== -->
    <template v-else>
      <!-- Hero 轮播 + 搜索 -->
      <HeroBanner />

    <!-- 移動端專屬：服務宮格 + 推廣位 + 入會優惠券（PC 端隱藏） -->
    <div class="mobile-only">
      <MobileServiceGrid />
      <MobileHomePromo />
    </div>


    <!-- 中國短線 產品列表（id 供導航「廣東短線」錨點跳轉） -->
    <TourSection
      id="guangdong"
      title="廣東短線"
      :cities="shortCities"
      active-city="河源"
      :tours="guangdongTours"
      more-text='更多"廣東短線"線路'
      more-to="/category?cat=guangdong"
    />

    <!-- 中國長線 產品列表 -->
    <TourSection
      title="中國長線"
      :cities="longCities"
      :tours="chinaLongTours"
      more-text='更多"中國長線"線路'
      more-to="/category?cat=china-long"
    />

    <!-- 亞洲系列 產品列表 -->
    <TourSection
      title="亞洲系列"
      :cities="asiaCities"
      :tours="asiaToursList"
      more-text='更多"亞洲系列"線路'
      more-to="/category?cat=asia"
    />

    <!-- 熱門目的地專題 -->
    <section class="section">
      <div class="container">
        <div class="section-title">
          <h2>熱門<span class="highlight">目的地</span>專題</h2>
          <NuxtLink to="/destination" class="more-link">
            全部目的地
            <UIcon name="i-lucide-chevron-right" />
          </NuxtLink>
        </div>

        <ul class="home-dest-grid">
          <li v-for="destination in homeDestinations" :key="destination.slug">
            <NuxtLink :to="`/destination/${destination.slug}`" class="home-dest-card">
              <NuxtImg
                class="home-dest-card__img"
                :src="destination.image"
                :alt="`${destination.name}旅行團`"
                format="webp"
                width="600"
                height="450"
                sizes="(max-width: 640px) 45vw, 300px"
                loading="lazy"
              />
              <div class="home-dest-card__body">
                <strong class="home-dest-card__name">{{ destination.name }}</strong>
                <span class="home-dest-card__tagline">{{ destination.tagline }}</span>
              </div>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- 出行全攻略（id 供導航「攻略」錨點跳轉） -->
    <GuideSection id="blog" class="section-alt" title="出行全攻略" :guides="guides" />

    <!-- 為什麼選擇旅遊360 -->
    <section class="section">
      <div class="container">
        <h2 class="why-choose__title">為什麼<span>選擇</span>旅遊360</h2>
        <div class="why-choose__grid">
          <div class="why-choose__col">
            <div v-for="item in benefitsLeft" :key="item.title" class="why-choose__item">
              <NuxtImg
                class="why-choose__icon"
                :src="item.icon"
                :alt="item.title"
                format="webp"
                width="48"
                height="48"
                loading="lazy"
              />
              <h3>{{ item.title }}</h3>
              <p>{{ item.text }}</p>
            </div>
          </div>

          <NuxtImg
            class="why-choose__image"
            src="/images/why-choose.webp"
            alt=""
            width="640"
            height="480"
            loading="lazy"
          />

          <div class="why-choose__col">
            <div v-for="item in benefitsRight" :key="item.title" class="why-choose__item">
              <NuxtImg
                class="why-choose__icon"
                :src="item.icon"
                :alt="item.title"
                format="webp"
                width="48"
                height="48"
                loading="lazy"
              />
              <h3>{{ item.title }}</h3>
              <p>{{ item.text }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 用戶評價 -->
    <section class="section section-alt">
      <div class="container">
        <h2 class="home-section__title">用戶評價</h2>
      </div>
      <div class="reviews__marquee">
        <UMarquee
          pause-on-hover
          :overlay="false"
          :ui="{ root: '[--gap:--spacing(4)] [--duration:60s]', content: 'w-auto py-1' }"
        >
          <UPageCard
            v-for="(testimonial, index) in testimonials"
            :key="index"
            variant="subtle"
            :description="testimonial.quote"
            :ui="{
              header: 'mb-3 flex w-full flex-row items-center justify-between gap-3',
              description: 'before:content-[open-quote] after:content-[close-quote] line-clamp-4 min-h-[108px]',
              footer: 'mt-auto pt-3'
            }"
            class="review-card w-80 shrink-0"
          >
            <template #header>
              <span class="review-card__rating">{{ testimonial.rating }}</span>
              <UUser v-bind="testimonial.user" size="sm" :ui="{ name: 'text-xs font-semibold' }" />
            </template>
            <template #footer>
              <span class="review-card__date">{{ testimonial.date }}</span>
            </template>
          </UPageCard>
        </UMarquee>
      </div>
    </section>

    <!-- 常見問題 FAQ -->
    <FaqSection class="section" title="常見問題" :groups="faqList" />
    </template>
  </div>
</template>

<script setup lang="ts">
import type { UserProps } from '@nuxt/ui'
import { asiaCities, longCities, shortCities } from '~/data/tours'
import { faqGroups } from '~/data/faqs'
import { destinations } from '~/data/destinations'
import { DESTINATIONS_MAX_CARDS } from '~~/shared/cms/sections'
import type { ResolvedHome, ResolvedHomeBlock } from '~~/server/repositories/home'

// 首頁未裝修（回退內建版面）時的 FAQ：優先用 CMS 已發佈的 scope=all 分組
const { groups: faqList } = useCmsFaq('all', faqGroups)

// 首頁未裝修時「出行全攻略」：優先讀 CMS 已發佈攻略，未初始化時回退內建
const { guides } = useCmsGuides()

// 首頁未裝修時三段產品列表：優先讀 CMS 已上架產品，未初始化時回退內建目錄（useCmsTours 內建回退）
const { tours: cmsTours } = useCmsTours()
const guangdongTours = computed(() => cmsTours.value.filter(tour => tour.category === 'guangdong'))
const chinaLongTours = computed(() => cmsTours.value.filter(tour => tour.category === 'china-long'))
const asiaToursList = computed(() => cmsTours.value.filter(tour => tour.category === 'asia'))

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// 首頁裝修：後台已設定並發佈時按區塊與順序渲染，否則回退內建版面
const route = useRoute()
const { data: cmsHome } = await useFetch<{ data: ResolvedHome | null }>('/api/public/home', {
  key: 'cms-home',
  query: computed(() => (route.query.preview === '1' ? { preview: '1' } : undefined))
})

// 後台編輯器畫布（?preview=1 且被 iframe 嵌入）：改由父頁面推來的草稿解析結果渲染，支援選中與拖曳排序。
// 非預覽 / 非嵌入時 embedded 永遠為 false，前台行為完全不變。
const EditorSectionCanvas = defineAsyncComponent(
  () => import('~/components/editor/EditorSectionCanvas.vue')
)
const { embedded, blocks: canvasBlocks, hasBlocks, reorderSections, reorderTourItems, deleteSection } =
  useEditorCanvasHost({ preview: route.query.preview === '1' })
const cmsBlocks = computed<ResolvedHomeBlock[]>(() => cmsHome.value?.data?.blocks ?? [])
const cmsConfigured = computed(() => cmsBlocks.value.length > 0)

// 首頁目的地入口：精選跨分類的熱門目的地（順序固定，最多 6 張）
const homeDestinationSlugs = ['guangzhou', 'shenzhen', 'heyuan', 'huizhou', 'guilin', 'beijing', 'vietnam', 'japan', 'korea']
const homeDestinations = destinations
  .filter(destination => homeDestinationSlugs.includes(destination.slug))
  .slice(0, DESTINATIONS_MAX_CARDS)

// 牌照號碼與 Logo 由 CMS 全局設定（brand.licenceNo / brand.logo）提供，未填時用預設值
const { global: cmsGlobal } = useCmsChrome()
const agencyLicenceNo = computed(() => {
  const brand = (cmsGlobal.value?.brand ?? {}) as { licenceNo?: string }
  return brand.licenceNo?.trim() || '354516'
})
const agencyLogoPath = computed(() => {
  const brand = (cmsGlobal.value?.brand ?? {}) as { logo?: string }
  return brand.logo?.trim() || '/images/travel-360-logo.webp'
})

useHead(() => ({
  title: '旅遊360 | 首頁 - 世界各地旅行團、高鐵團、廣東短線專家',
  // 首頁結構化資料：網站實體（WebSite）＋旅行社實體（TravelAgency），兩者以 @id 互相引用
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        websiteSchema(siteUrl),
        travelAgencySchema(siteUrl, agencyLicenceNo.value, agencyLogoPath.value)
      ])
    }
  ]
}))

// 為什麼選擇旅遊360
const benefits = [
  { icon: '/images/icon-1.webp', title: '一站式旅遊服務', text: '旅行團、機票、酒店、高鐵團及玩樂體驗一應俱全' },
  { icon: '/images/icon-2.webp', title: '多元旅遊、豐儉由人', text: '從熱門目的地到深度特色體驗，滿足不同旅遊方式與預算' },
  { icon: '/images/icon-3.webp', title: '專業團隊、全程支援', text: '由旅程規劃、預訂到出發，專業團隊一路貼心服務' },
  { icon: '/images/icon-4.webp', title: '行程講究、體驗更好', text: '精選酒店、餐飲及特色活動，讓旅程不只遊覽更多，而是體驗更好' }
]

// 中間放插圖，左、右各一半
const benefitsLeft = computed(() => benefits.slice(0, Math.ceil(benefits.length / 2)))
const benefitsRight = computed(() => benefits.slice(Math.ceil(benefits.length / 2)))

// 用戶評價
const testimonials: { rating: string, user: UserProps, quote: string, date: string }[] = [
  {
    rating: '5.0/5分',
    user: { name: '會員 U1***58' },
    quote: '領隊 Venus 很友善😃每晚都 whatsapp 第 2 日的提示給大家，讓大家有所準備🙏；另外會記得其中一位家人不吃海鮮，很照顧每一位，一切盡力安排。導遊 Josephine 在車上的講解有趣，並不沉悶（第 1 次參加旅行團是沒有在車上訓覺的），能很貼地講到當地的現況，非常專業。',
    date: '2026年12月14日 21:40'
  },
  {
    rating: '5.0/5分',
    user: { name: '遊客' },
    quote: '今次參加珠海航展團，成個旅程體驗非常出色，導遊講解安排絕對值得高度讚賞。事事前規劃充足、心思細密，無論係行程路線、入住酒店、每日膳食，都安排得非常妥善、貼心到位。行程節奏舒服唔趕、鬆緊有度，酒店環境整潔舒適，餐飲搭配合適，令我哋一班來自香港嘅團友全程都玩得好開心。',
    date: '2026年12月14日 14:02'
  },
  {
    rating: '5.0/5分',
    user: { name: '會員 M0***91' },
    quote: '我們參加了旅遊360嘅「漳州、廈門四天高鐵團」，12月9號出發。行程包括參觀南靖土樓群、漫遊鼓浪嶼，以及探索廈門規模最大的八市，安排舒適充實。領隊 Amanda Ip 細心照顧團友，拍攝技巧出色👍👍👍。導遊郭瓏華詳細講解景點，有問必答，簡直係一本行走嘅旅遊百科。',
    date: '2026年12月12日 23:37'
  },
  {
    rating: '5.0/5分',
    user: { name: 'Michael Liu' },
    quote: '我們老兩口報的名，玩得很開心。旅遊360嘅同事人很友好，行程節奏適中，全程都有人跟進，好放心。',
    date: '2024年12月'
  },
  {
    rating: '5.0/5分',
    user: { name: 'Kristin Lee' },
    quote: '作為重度旅行挑剔症患者，這次和閨蜜的雲南之行完全被旅遊360圈粉！原本擔心雨季出行不便，客服不僅提前發來詳細的天氣預報，還貼心推薦了備選路線。',
    date: '2025年3月'
  },
  {
    rating: '5.0/5分',
    user: { name: 'David Chen' },
    quote: '旅遊360的服務非常周到，行程安排合理，導遊專業熱情。這次川西之旅讓我印象深刻，強烈推薦！',
    date: '2025年2月'
  },
  {
    rating: '5.0/5分',
    user: { name: 'Sarah Wong' },
    quote: '作為退休老人，第一次跟團出遊本來有點緊張。旅遊360嘅團隊好有耐性，吃住行都很滿意，下次還會選擇他們。',
    date: '2025年1月'
  },
  {
    rating: '5.0/5分',
    user: { name: '會員 K7***23' },
    quote: '第二次參加旅遊360嘅旅行團，行程唔會太趕，領隊同導遊都好專業，全程有問題都即刻回覆，行程細節交代得好清楚。',
    date: '2026年12月10日 20:05'
  }
]
</script>

<style scoped>
/* 導航錨點：#廣東短線 / #攻略 跳轉時，預留固定頁首的高度避免被遮擋 */
#guangdong,
#blog {
  scroll-margin-top: calc(var(--header-height) + 16px);
}

@media (max-width: 768px) {
  #guangdong,
  #blog {
    scroll-margin-top: calc(var(--header-height-mobile) + 12px);
  }
}
</style>