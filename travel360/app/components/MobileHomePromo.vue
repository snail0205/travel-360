<template>
  <section class="m-promo">
    <!-- 推廣 Banner（錨點 #offers 供底部導航「優惠」定位） -->
    <div class="container">
      <NuxtLink id="offers" :to="bannerTo" class="m-promo__banner">
        <NuxtImg
          :src="bannerImage"
          alt="旅遊360 精選旅遊優惠"
          width="720"
          height="206"
          sizes="xs:100vw sm:100vw md:100vw"
          loading="lazy"
        />
      </NuxtLink>
    </div>

    <!-- 精選優惠卡片 -->
    <div class="container m-promo__cards">
      <NuxtLink
        v-for="tour in promoCards"
        :key="tour.tourId"
        :to="`/tour/${tour.tourId}`"
        class="m-promo-card"
      >
        <div class="m-promo-card__cover">
          <NuxtImg
            :src="tour.imageUrl"
            :alt="tour.title"
            width="360"
            height="240"
            sizes="xs:50vw lg:360px"
            loading="lazy"
          />
        </div>
        <div class="m-promo-card__body">
          <h3 class="m-promo-card__title">{{ tour.title }}</h3>
          <p v-if="tour.price != null" class="m-promo-card__price">HK${{ tour.price }}<span> 起</span></p>
        </div>
      </NuxtLink>
    </div>

    <!-- 新會員優惠券 -->
    <div class="container">
      <div class="m-member">
        <span class="m-member__icon"><UIcon name="i-lucide-gift" /></span>
        <p class="m-member__text">新登記入會即賞總值<em>$1300</em>優惠券!</p>
        <a href="#" class="m-member__btn">登入</a>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { asiaTours } from '~/data/tours'

// CMS 首頁裝修可傳入；為空時回退內建推廣位與精選團號
interface PromoCard {
  tourId: string
  title: string
  imageUrl: string
  price?: number
}

const props = withDefaults(
  defineProps<{
    items?: PromoCard[]
    bannerImage?: string
    bannerTo?: string
  }>(),
  {
    items: () => [],
    bannerImage: '/images/carousel-4.webp',
    bannerTo: '/category'
  }
)

// 內建精選：取亞洲系列中的日本、韓國團（真實資料，非造數）
const defaultCards: PromoCard[] = asiaTours
  .filter(tour => tour.id === 'ARB005' || tour.id === 'AHG014')
  .map(tour => ({ tourId: tour.id, title: tour.title, imageUrl: tour.imageUrl, price: tour.price }))

const promoCards = computed(() => (props.items.length ? props.items : defaultCards))
</script>

<style scoped>
.m-promo {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px 0 4px;
}

/* 推廣 Banner */
.m-promo__banner {
  display: block;
  overflow: hidden;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.m-promo__banner img {
  display: block;
  width: 100%;
  aspect-ratio: 2.4 / 1;
  object-fit: cover;
}

/* 優惠卡片 */
.m-promo__cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.m-promo-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.m-promo-card__cover {
  aspect-ratio: 16 / 10;
  background: #eef1f5;
}

.m-promo-card__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.m-promo-card__body {
  padding: 10px 12px 12px;
}

.m-promo-card__title {
  display: -webkit-box;
  min-height: 2.9em;
  overflow: hidden;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.45;
  color: var(--color-text);
}

.m-promo-card__price {
  margin-top: 6px;
  font-size: 1rem;
  font-weight: 800;
  color: var(--color-accent);
}

.m-promo-card__price span {
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--color-text-muted);
}

/* 新會員優惠券 */
.m-member {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: linear-gradient(135deg, #eaf3ff, #ffffff);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
}

.m-member__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #fff;
  color: var(--color-accent);
  font-size: 1.375rem;
  box-shadow: var(--shadow-sm);
}

.m-member__text {
  flex: 1;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.5;
  color: var(--color-text);
}

.m-member__text em {
  font-style: normal;
  font-weight: 800;
  color: var(--color-accent);
}

.m-member__btn {
  flex-shrink: 0;
  padding: 8px 22px;
  border-radius: 999px;
  background: var(--color-primary);
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
}
</style>
