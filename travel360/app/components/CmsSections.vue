<template>
  <template v-for="block in blocks" :key="block.id">
    <HeroBanner v-if="block.type === 'banner'" :banners="bannerSlides(block)" :editable="editable" />

    <div v-else-if="block.type === 'mobile-service-grid'" class="mobile-only">
      <MobileServiceGrid :services="serviceItems(block)" />
    </div>

    <div v-else-if="block.type === 'mobile-promo'" class="mobile-only">
      <MobileHomePromo :items="promoItems(block)" />
    </div>

    <!-- 首屏以下區塊改用「可見範圍才水合」（Nuxt lazy hydration）：
         SSR HTML 不變、SEO 不受影響，但元件 JS 要等滾到附近才下載與水合，
         可大幅降低初始主執行緒工作量（TBT / LCP 的 render delay）。
         後台編輯器畫布（editable）需要即時互動，維持同步水合。 -->
    <LazyTourSection
      v-else-if="block.type === 'tour-list' && !editable"
      hydrate-on-visible
      v-bind="tourSectionProps(block)"
    />
    <TourSection
      v-else-if="block.type === 'tour-list'"
      v-bind="tourSectionProps(block)"
    />

    <section v-else-if="block.type === 'destinations'" class="section">
      <div class="container">
        <div class="section-title">
          <h2>{{ block.title || '熱門目的地專題' }}</h2>
          <NuxtLink to="/destination" class="more-link">
            全部目的地
            <UIcon name="i-lucide-chevron-right" />
          </NuxtLink>
        </div>

        <ul class="home-dest-grid">
          <li v-for="destination in destinationList(block)" :key="destination.id">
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

    <LazyGuideSection
      v-else-if="block.type === 'guides' && !editable"
      hydrate-on-visible
      v-bind="guideSectionProps(block)"
    />
    <GuideSection
      v-else-if="block.type === 'guides'"
      v-bind="guideSectionProps(block)"
    />

    <section v-else-if="block.type === 'why-us'" class="section">
      <div class="container">
        <h2 class="why-choose__title">{{ block.title || '為什麼選擇旅遊360' }}</h2>
        <div class="why-choose__grid">
          <div class="why-choose__col">
            <div v-for="item in whyUs(block).left" :key="item.title" class="why-choose__item">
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
            v-if="whyUs(block).image"
            class="why-choose__image"
            :src="whyUs(block).image"
            alt=""
            width="640"
            height="480"
            loading="lazy"
          />

          <div class="why-choose__col">
            <div v-for="item in whyUs(block).right" :key="item.title" class="why-choose__item">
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

    <section v-else-if="block.type === 'reviews'" class="section section-alt">
      <div class="container">
        <h2 class="home-section__title">{{ block.title || '用戶評價' }}</h2>
      </div>
      <div class="reviews__marquee">
        <UMarquee
          pause-on-hover
          :overlay="false"
          :ui="{ root: '[--gap:--spacing(4)] [--duration:60s]', content: 'w-auto py-1' }"
        >
          <UPageCard
            v-for="(review, index) in reviewCards(block)"
            :key="index"
            variant="subtle"
            :description="review.quote"
            :ui="{
              header: 'mb-3 flex w-full flex-row items-center justify-between gap-3',
              description: 'before:content-[open-quote] after:content-[close-quote] line-clamp-4 min-h-[108px]',
              footer: 'mt-auto pt-3'
            }"
            class="review-card w-80 shrink-0"
          >
            <template #header>
              <span class="review-card__rating">{{ review.rating }}</span>
              <UUser v-bind="review.user" size="sm" :ui="{ name: 'text-xs font-semibold' }" />
            </template>
            <template #footer>
              <span class="review-card__date">{{ review.date }}</span>
            </template>
          </UPageCard>
        </UMarquee>
      </div>
    </section>

    <LazyFaqSection
      v-else-if="block.type === 'faq' && !editable"
      hydrate-on-visible
      v-bind="faqSectionProps(block)"
    />
    <FaqSection
      v-else-if="block.type === 'faq'"
      v-bind="faqSectionProps(block)"
    />
  </template>
</template>

<script setup lang="ts">
import type { UserProps } from '@nuxt/ui'
import type {
  ResolvedBannerItem,
  ResolvedDestinationCard,
  ResolvedFaqGroup,
  ResolvedGuideCard,
  ResolvedPromoItem,
  ResolvedReviewItem,
  ResolvedSection,
  ResolvedServiceItem,
  ResolvedShortTour,
  ResolvedWhyUsItem
} from '~~/server/repositories/sections'

/**
 * 前台頁面區塊渲染（首頁裝修與著陸頁共用）。
 *
 * 接收服務端已解析的區塊清單（ResolvedSection[]），按 type 分派到對應展示組件；
 * 型別與解析邏輯見 shared/cms/sections.ts 與 server/repositories/sections.ts。
 */
const props = withDefaults(
  defineProps<{
    blocks: ResolvedSection[]
    /** 後台編輯器畫布模式：把可互動標記（banner / 產品卡）傳給子組件；前台不傳 */
    editable?: boolean
  }>(),
  { editable: false }
)

// ---- 區塊元件的 props 綁定（同步水合 / 延遲水合兩條分支共用同一份）----
function tourSectionProps(block: ResolvedSection) {
  const data = tourData(block)
  return {
    id: block.anchor || undefined,
    title: block.title,
    cities: data.cities,
    tours: data.tours,
    moreText: data.moreText,
    moreTo: data.moreLink,
    editable: props.editable
  }
}

function guideSectionProps(block: ResolvedSection) {
  return {
    id: block.anchor || undefined,
    class: 'section-alt',
    title: block.title || '出行全攻略',
    guides: guideList(block)
  }
}

function faqSectionProps(block: ResolvedSection) {
  return {
    class: 'section',
    title: block.title || '常見問題',
    groups: faqGroupsOf(block)
  }
}

// ---- 區塊取值（收斂型別，避免模板內斷言）----
function bannerSlides(block: ResolvedSection): ResolvedBannerItem[] {
  const data = block.data as { pc?: ResolvedBannerItem[]; mobile?: ResolvedBannerItem[] }
  return data.pc?.length ? data.pc : (data.mobile ?? [])
}

function serviceItems(block: ResolvedSection): ResolvedServiceItem[] {
  return (block.data.items as ResolvedServiceItem[] | undefined) ?? []
}

function promoItems(block: ResolvedSection): ResolvedPromoItem[] {
  return (block.data.items as ResolvedPromoItem[] | undefined) ?? []
}

function tourData(block: ResolvedSection) {
  const data = block.data as {
    cities?: string[]
    moreText?: string
    moreLink?: string | null
    tours?: ResolvedShortTour[]
  }
  return {
    cities: data.cities ?? [],
    tours: data.tours ?? [],
    moreText: data.moreText || '查看更多',
    moreLink: data.moreLink || '/category'
  }
}

function destinationList(block: ResolvedSection): ResolvedDestinationCard[] {
  return (block.data.list as ResolvedDestinationCard[] | undefined) ?? []
}

function guideList(block: ResolvedSection): ResolvedGuideCard[] {
  return (block.data.list as ResolvedGuideCard[] | undefined) ?? []
}

function whyUs(block: ResolvedSection) {
  const data = block.data as { image?: string; left?: ResolvedWhyUsItem[]; right?: ResolvedWhyUsItem[] }
  return { image: data.image ?? '', left: data.left ?? [], right: data.right ?? [] }
}

function reviewCards(block: ResolvedSection) {
  const items = (block.data.items as ResolvedReviewItem[] | undefined) ?? []
  return items.map(item => ({
    rating: `${item.score}/5分`,
    user: { name: item.name, ...(item.avatar ? { avatar: { src: item.avatar } } : {}) } as UserProps,
    quote: item.text,
    date: item.date
  }))
}

function faqGroupsOf(block: ResolvedSection): ResolvedFaqGroup[] {
  const groups = (block.data.groups as ResolvedFaqGroup[] | undefined) ?? []
  return groups.filter(group => group.items.length > 0)
}
</script>

<!-- 全域樣式：這些類別同時被著陸頁與首頁內建版面使用，故不限定 scoped -->
<style>
.section-alt {
  background: #fff;
}

.home-section__title {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 24px;
}

/* 熱門目的地專題：PC 3×2（最多 6 張），行動端改為橫向滑動列表 */
.home-dest-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.home-dest-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-bg-white);
  overflow: hidden;
  color: inherit;
  transition: var(--transition);
}

.home-dest-card:hover {
  border-color: var(--color-primary);
  box-shadow: var(--shadow-hover);
  transform: translateY(-3px);
}

.home-dest-card__img {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  background: #eef1f5;
  transition: transform 0.4s ease;
}

.home-dest-card:hover .home-dest-card__img {
  transform: scale(1.05);
}

.home-dest-card__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px 18px;
}

.home-dest-card__name {
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--color-text);
}

.home-dest-card__tagline {
  font-size: 0.8125rem;
  line-height: 1.7;
  color: var(--color-text-light);
}

/* 行動端：改為可橫向滑動的卡片列表，第 2 張露出邊緣提示可滑動 */
@media (max-width: 768px) {
  .home-dest-grid {
    display: flex;
    gap: 14px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    /* 負 margin 讓卡片可滑到容器貼邊，仍保留左右安全內距 */
    margin-inline: -16px;
    padding: 0 16px 4px;
  }

  .home-dest-grid::-webkit-scrollbar {
    display: none;
  }

  .home-dest-grid > li {
    flex: 0 0 78%;
    scroll-snap-align: start;
  }
}

/* 為什麼選擇旅遊360 */
.why-choose__title {
  text-align: center;
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 48px;
}

.why-choose__title span {
  color: var(--color-primary);
}

/* 左邊兩個、中間插圖、右邊兩個 */
.why-choose__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 0 clamp(24px, 4vw, 72px);
}

.why-choose__col {
  display: flex;
  flex-direction: column;
  gap: 36px;
}

.why-choose__image {
  width: 18rem;
  max-width: 100%;
  height: auto;
  justify-self: center;
}

.why-choose__icon {
  width: 2.4rem;
  height: 2.4rem;
  object-fit: contain;
  margin-bottom: 12px;
}

.why-choose__item h3 {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 8px;
}

.why-choose__item p {
  font-size: 0.9375rem;
  color: var(--color-text-light);
  line-height: 1.7;
}

/* 用戶評價：單行無縫橫向滾動 */
.reviews__marquee {
  padding: 4px 0;
}

.review-card__rating {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: var(--radius-sm);
  background: var(--color-primary);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
}

.review-card__date {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

@media (max-width: 1024px) {
  .why-choose__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 36px;
  }

  .why-choose__image {
    width: 15rem;
  }
}

@media (max-width: 640px) {
  .review-card {
    width: 16rem;
  }
}
</style>
