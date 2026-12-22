<template>
  <div class="branches-page">
    <!-- 頁面標題：背景圖 + 搜尋框（沿用首頁搜尋面板樣式，不含日期） -->
    <section class="page-hero">
      <NuxtImg
        class="page-hero__bg"
        src="/images/carousel-5.webp"
        alt="旅遊360 分行網絡"
        format="webp"
        :width="1536"
        :height="414"
        sizes="xs:100vw sm:100vw md:100vw lg:100vw xl:100vw xxl:100vw"
        loading="eager"
        fetchpriority="high"
        :preload="{ fetchPriority: 'high' }"
      />
      <div class="page-hero__shade" aria-hidden="true" />

      <div class="page-hero__inner container">
        <h1 class="page-title">分行地址</h1>
        <p class="page-subtitle">全港 12 間分行遍佈港九新界，歡迎親臨門市或致電查詢</p>

        <div class="search-inner">
          <!-- 選擇地址 -->
          <div class="search-field">
            <label>選擇地址</label>
            <USelectMenu
              v-model="selectedBranch"
              :items="branchOptions"
              placeholder="全部分行"
              size="lg"
              class="search-control"
            />
          </div>

          <!-- 文字搜索 -->
          <div class="search-field">
            <label>文字搜索</label>
            <UInput
              v-model="keyword"
              icon="i-lucide-search"
              placeholder="輸入分行名稱 / 地址 / 電話"
              size="lg"
              class="search-control"
            />
          </div>

          <UButton
            label="搜尋"
            color="success"
            size="lg"
            class="search-submit"
            @click="scrollToResults"
          />
        </div>
      </div>
    </section>

    <section id="branch-results" class="section">
      <div class="container">
        <UBreadcrumb :items="breadcrumbItems" class="crumbs" />

        <div v-if="filteredBranches.length" class="branch-grid">
          <article v-for="branch in filteredBranches" :key="branch.code" class="branch-card">
            <div class="branch-card__media">
              <!-- 底層：同一張圖放大模糊，用來填滿容器、避免白邊（純裝飾） -->
              <NuxtImg
                class="branch-card__bg"
                :src="branch.image"
                alt=""
                aria-hidden="true"
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 400px"
                format="webp"
                loading="lazy"
              />
              <!-- 前景：完整照片，不裁切 -->
              <NuxtImg
                class="branch-card__img"
                :src="branch.image"
                :alt="`${branch.name}門市`"
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 400px"
                format="webp"
                loading="lazy"
              />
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

        <p v-else class="branch-empty">找不到符合條件的分行，請調整搜尋條件。</p>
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

// ===== 搜尋：選擇地址 + 文字搜索 =====
const ALL = '全部分行'
const selectedBranch = ref(ALL)
const keyword = ref('')

const branchOptions = [ALL, ...branches.map(b => b.name)]

const filteredBranches = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return branches.filter((b) => {
    if (selectedBranch.value !== ALL && b.name !== selectedBranch.value) return false
    if (!kw) return true
    return [b.name, b.address, b.phone, b.code].some(text => text.toLowerCase().includes(kw))
  })
})

function scrollToResults() {
  if (!import.meta.client) return
  document.getElementById('branch-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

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
  position: relative;
  overflow: hidden;
  color: #fff;
  padding: 72px 0 48px;
  background: #10233d;
}

.page-hero__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  /* 從圖片頭部（上緣）開始截取 */
  object-position: center 15%;
}

.page-hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(6, 18, 36, 0.58) 0%,
    rgba(6, 18, 36, 0.32) 45%,
    rgba(6, 18, 36, 0.68) 100%
  );
}

.page-hero__inner {
  position: relative;
  z-index: 1;
}

.page-title {
  font-size: 2.25rem;
  font-weight: 800;
  margin-bottom: 8px;
  text-align: center;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);
}

.page-subtitle {
  font-size: 1rem;
  color: rgba(255, 255, 255, 0.88);
  text-align: center;
}

/* ===== 搜尋面板（沿用 TourSearchPanel 樣式：選擇地址 + 文字搜索，不含日期） ===== */
.search-inner {
  margin-top: 28px;
  background: #fff;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  padding: 20px;
  display: grid;
  grid-template-columns: 1fr 1.4fr auto;
  gap: 16px;
  align-items: end;
}

.search-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.search-field label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-light);
  text-align: left;
}

.search-control {
  width: 100%;
}

/* CTA 用較深的綠色底，與 TourSearchPanel 一致 */
.search-submit {
  background: #15803d;
  justify-content: center;
}

.search-submit:hover {
  background: #166534;
}

.branch-empty {
  padding: 48px 16px;
  text-align: center;
  color: var(--color-text-light);
  background: #fff;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
}

#branch-results {
  scroll-margin-top: calc(var(--header-height) + 16px);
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
  /* 固定圖片顯示框；底層模糊圖會填滿整個框，故不會出現白邊 */
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: #fff;
}

.branch-card__bg {
  /* 底層裝飾：同一張圖放大模糊鋪滿容器 */
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(16px) saturate(1.1);
  transform: scale(1.15); /* 放大避免模糊邊緣透出白邊 */
}

.branch-card__img {
  /* 前景：完整照片置中，等比縮放、不裁切 */
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.branch-card__badge {
  position: absolute;
  z-index: 2;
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
  width: 1em;
  height: 1em;
  /* 與首行文字垂直置中：行框高 1.6em、圖示 1em → 上方留白 (1.6 - 1) / 2 = 0.3em */
  margin-top: 0.35em;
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
  .page-hero {
    padding: 40px 0 32px;
  }

  .page-title {
    font-size: 1.625rem;
  }

  .search-inner {
    grid-template-columns: 1fr;
    padding: 16px;
    gap: 12px;
    margin-top: 20px;
  }

  .search-submit {
    width: 100%;
  }

  /* 移動端：分行列表改為「橫向滑動列表」（1 行，左右滑動），與首頁板塊一致 */
  .branch-grid {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 16px;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    /* 破出容器左右內邊距：滑動時卡片可貼到屏幕邊緣，露出下一張提示可滑 */
    margin-inline: -16px;
    padding: 4px 16px 10px;
  }

  .branch-grid::-webkit-scrollbar {
    display: none;
  }

  /* 單張卡片寬度：一屏約 1.28 張，右側露出下一張 */
  .branch-grid > * {
    flex: 0 0 78%;
    scroll-snap-align: start;
  }

  .branch-card:hover {
    transform: none;
  }

  #branch-results {
    scroll-margin-top: calc(var(--header-height-mobile) + 16px);
  }
}
</style>
