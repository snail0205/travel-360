<template>
  <div class="branches-page">
    <!-- 頁面標題 -->
    <div class="page-hero">
      <div class="container">
        <h1 class="page-title">分行地址</h1>
        <p class="page-subtitle">全港 12 間分行遍佈港九新界，歡迎親臨門市或致電查詢</p>
      </div>
    </div>

    <section class="section">
      <div class="container">
        <UBreadcrumb :items="breadcrumbItems" class="crumbs" />

        <div class="branch-grid">
          <article v-for="branch in branches" :key="branch.code" class="branch-card">
            <div class="branch-card__media">
              <NuxtImg
                :src="branch.image"
                :alt="`${branch.name}門市`"
                width="800"
                height="600"
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 400px"
                format="webp"
                loading="lazy"
              />
              <span v-if="branch.flagship" class="branch-card__badge">旗艦店</span>
            </div>

            <div class="branch-card__body">
              <h2 class="branch-card__name">{{ branch.name }}</h2>
              <p class="branch-card__row">
                <UIcon name="i-lucide-map-pin" class="branch-card__icon" />
                <span>{{ branch.address }}</span>
              </p>
              <a class="branch-card__row branch-card__tel" :href="branch.tel" :data-track-placement="`branch-${branch.code}`">
                <UIcon name="i-lucide-phone" class="branch-card__icon" />
                <span>{{ branch.phone }}</span>
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
interface Branch {
  /** 門店代碼，同時對應 /images 下的圖片檔名 */
  code: string
  name: string
  image: string
  address: string
  phone: string
  tel: string
  flagship?: boolean
}

const branches: Branch[] = [
  { code: 'MK', name: '旺角分行', image: '/images/MK.png', address: '旺角 招商永隆銀行中心 3樓313室', phone: '2332 6933', tel: 'tel:23326933' },
  { code: 'MK-Eurpoe', name: '旺角歐洲分行', image: '/images/MK-Eurpoe.png', address: '旺角 招商永隆銀行中心 3樓313B室', phone: '2332 6933', tel: 'tel:23326933' },
  { code: 'CB', name: '銅鑼灣分行', image: '/images/CB.png', address: '銅鑼灣 恒隆中心 7樓707室', phone: '2126 7266', tel: 'tel:21267266', flagship: true },
  { code: 'TW', name: '荃灣分行', image: '/images/TW.png', address: '荃灣 南豐中心 1樓A19號鋪', phone: '2151 5009', tel: 'tel:21515009' },
  { code: 'SM', name: '石門分行', image: '/images/SM.jpg', address: '石門 京瑞廣場2期 138B3號鋪', phone: '2566 3288', tel: 'tel:25663288' },
  { code: 'SS', name: '上水分行', image: '/images/SS.png', address: '上水 名都商場 2樓46B鋪', phone: '2123 9878', tel: 'tel:21239878' },
  { code: 'TM', name: '屯門分行', image: '/images/TM.jpg', address: '屯門 華都花園商場 1樓地下29號鋪', phone: '2151 5038', tel: 'tel:21515038' },
  { code: 'TP', name: '大埔分行', image: '/images/TP.png', address: '大埔 寶湖花園商場 L2 213B1舖', phone: '2121 0500', tel: 'tel:21210500' },
  { code: 'KT', name: '觀塘分行', image: '/images/KT.png', address: '觀塘 鱈魚恤中心 13樓20號鋪', phone: '2116 0023', tel: 'tel:21160023' },
  { code: 'CW', name: '柴灣分行', image: '/images/CW.png', address: '柴灣 新翠花園商場 L4-29,36,37號鋪', phone: '2180 7101', tel: 'tel:21807101' },
  { code: 'TS', name: '天水圍分行', image: '/images/TS.png', address: '天水圍 新北江原宿商場 1樓D25鋪', phone: '2122 9399', tel: 'tel:21229399' },
  { code: 'YL', name: '元朗分行', image: '/images/YL.png', address: '元朗 合益廣場 1樓C9鋪', phone: '2114 0025', tel: 'tel:21140025' }
]

const siteUrl = String(useRuntimeConfig().public.siteUrl)

const breadcrumbItems = [
  { label: '首頁', to: '/' },
  { label: '分行地址', to: '/branches' }
]

useHead({
  title: '分行地址 | 旅遊360',
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        breadcrumbSchema(siteUrl, [
          { label: '首頁', to: '/' },
          { label: '分行地址' }
        ])
      ])
    }
  ]
})

useSeoMeta({
  description: '旅遊360 全港分行地址及聯絡電話：旺角、旺角歐洲、銅鑼灣、荃灣、石門、上水、屯門、大埔、觀塘、柴灣、天水圍、元朗，歡迎親臨門市或致電查詢報名。'
})
</script>

<style scoped>
.page-hero {
  background: linear-gradient(135deg, var(--color-primary), var(--color-primary-dark));
  color: #fff;
  padding: 48px 0;
}

.page-title {
  font-size: 2.25rem;
  font-weight: 800;
  margin-bottom: 8px;
  text-align: center;
}

.page-subtitle {
  font-size: 1rem;
  opacity: 0.9;
  text-align: center;
}

.crumbs {
  margin-bottom: 24px;
}

.branch-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
}

.branch-card {
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  transition: var(--transition);
  display: flex;
  flex-direction: column;
}

.branch-card:hover {
  box-shadow: var(--shadow-hover);
  transform: translateY(-4px);
}

.branch-card__media {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: var(--color-bg);
}

.branch-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.branch-card__badge {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--color-accent);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
}

.branch-card__body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.branch-card__name {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text);
}

.branch-card__row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.9375rem;
  color: var(--color-text-light);
  line-height: 1.6;
}

.branch-card__icon {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin-top: 3px;
  color: var(--color-primary);
}

.branch-card__tel {
  color: var(--color-accent);
  font-weight: 700;
  transition: var(--transition);
}

.branch-card__tel:hover {
  color: var(--color-primary);
}

@media (max-width: 1024px) {
  .branch-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .page-title {
    font-size: 1.625rem;
  }

  .branch-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }
}
</style>
