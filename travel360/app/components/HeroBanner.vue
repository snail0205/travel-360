<template>
  <section class="hero">
    <div class="hero-slides" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
      <div
        v-for="(banner, idx) in slides"
        :key="banner.id"
        class="slide"
        :class="{ active: idx === current }"
        :data-cms-banner-id="editable ? String(banner.id) : undefined"
      >
        <template v-if="idx === current">
          <!-- 有設定連結時整張海報可點擊 -->
          <component
            :is="banner.to && !editable ? 'NuxtLink' : 'div'"
            :to="banner.to || undefined"
            class="slide__media"
            @click="onSlideClick(banner)"
          >
            <!-- 底層：同一張海報放大模糊，僅在行動端用來填滿容器（純裝飾）。
                 這張圖在行動端是 LCP 元素，且經 blur(18px) 處理，低畫質完全看不出差異，
                 故只給小尺寸 + 低品質，把 LCP 的下載量壓到最低。 -->
            <NuxtImg
              class="slide__bg"
              :src="banner.image"
              alt=""
              aria-hidden="true"
              format="webp"
              quality="30"
              :width="320"
              :height="91"
              sizes="xs:100vw"
              loading="eager"
              fetchpriority="high"
            />
            <!-- 前景：海報本體 -->
            <NuxtImg
              class="slide__img"
              :src="banner.image"
              :alt="banner.title"
              format="webp"
              :width="1536"
              :height="439"
              sizes="xs:100vw sm:100vw md:100vw lg:100vw xl:100vw xxl:100vw"
              loading="eager"
              fetchpriority="high"
              :preload="{ fetchPriority: 'high' }"
            />
          </component>
        </template>
      </div>

      <!-- 轮播指示器 -->
      <div class="indicators">
        <button
          v-for="(banner, idx) in slides"
          :key="banner.id"
          class="indicator"
          :class="{ active: idx === current }"
          :aria-label="banner.title"
          :data-cms-allow-click="editable ? '' : undefined"
          @click="current = idx"
        />
      </div>

      <!-- 上一張 / 下一張（左右垂直居中、透明背景） -->
      <button
        class="hero-nav hero-nav--prev"
        aria-label="上一張"
        :data-cms-allow-click="editable ? '' : undefined"
        @click="prev"
      >
        <UIcon name="i-lucide-chevron-left" />
      </button>
      <button
        class="hero-nav hero-nav--next"
        aria-label="下一張"
        :data-cms-allow-click="editable ? '' : undefined"
        @click="next"
      >
        <UIcon name="i-lucide-chevron-right" />
      </button>
    </div>

    <!-- 搜索面板（與高鐵系列頁共用元件） -->
    <div class="search-panel container">
      <TourSearchPanel />
    </div>
  </section>
</template>

<script setup lang="ts">
import { banners as staticBanners } from '~/data/tours'

// CMS 首頁裝修傳入；為空時回退內建海報
type HeroSlide = { id: string | number; image: string; title: string; to?: string | null }

const props = withDefaults(
  defineProps<{
    banners?: HeroSlide[]
    /** 後台編輯器畫布模式：暫停自動輪播、阻擋跳轉與埋點、給幻燈片加 data-cms-banner-id */
    editable?: boolean
  }>(),
  { banners: () => [], editable: false }
)

const slides = computed<HeroSlide[]>(() => (props.banners.length ? props.banners : staticBanners))

const track = useTrack()

/** 海報點擊：僅在設定了連結時上報 banner_click；畫布模式不上報、不跳轉 */
function onSlideClick(banner: HeroSlide) {
  if (props.editable || !banner.to) return
  track.bannerClick({ target: String(banner.id), href: banner.to, extra: { banner_title: banner.title } })
}

const current = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

function startTimer() {
  if (timer || props.editable) return
  timer = setInterval(() => {
    if (slides.value.length < 2) return
    current.value = (current.value + 1) % slides.value.length
  }, 5000)
}
function stopTimer() {
  if (timer) {
    clearInterval(timer)
    timer = undefined
  }
}

// 來源切換（例如預覽草稿）時，避免索引越界
watch(() => slides.value.length, (len) => {
  if (current.value >= len) current.value = 0
})

// 畫布模式：暫停自動輪播，讓營運能穩定點選要更換的幻燈片
watch(() => props.editable, (editable) => {
  if (editable) stopTimer()
  else startTimer()
})

onMounted(startTimer)

onUnmounted(stopTimer)

// 手動切換上一張 / 下一張
function prev() {
  current.value = (current.value - 1 + slides.value.length) % slides.value.length
}

function next() {
  current.value = (current.value + 1) % slides.value.length
}

// 移動端：支援左右滑動切換（畫布模式停用，避免與編輯手勢衝突）
let touchStartX = 0
function onTouchStart(e: TouchEvent) {
  if (props.editable) return
  touchStartX = e.changedTouches[0]?.clientX ?? 0
}
function onTouchEnd(e: TouchEvent) {
  if (props.editable) return
  const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX
  if (Math.abs(dx) < 40) return
  if (dx > 0) prev()
  else next()
}

</script>

<style scoped>
.hero {
  position: relative;
}

.hero-slides {
  position: relative;
  width: 100%;
  /* 宽高按 banner 图片实际比例设定：
     carousel-1/4/5 为 9211×2480（≈3.71:1），carousel-2/3 为 1278×399、1616×502（≈3.2:1）
     取折中比例 3.5:1，兼顾两者、把裁切降到最低 */
  aspect-ratio: 3.5 / 1;
  overflow: hidden;
  background: #eef1f5;
}

.slide {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.8s ease;
}

.slide.active {
  opacity: 1;
}

/* 海報容器：有連結時為 <a>，否則為 <div>，需與 .slide 同層定位 */
.slide__media {
  position: absolute;
  inset: 0;
  display: block;
}

.slide__bg,
.slide__img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

/* 模糊底圖僅行動端使用，桌機隱藏 */
.slide__bg {
  display: none;
  object-fit: cover;
}

.slide__img {
  object-fit: cover;
  object-position: 20% center;
}

.indicators {
  position: absolute;
  bottom: 56px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  z-index: 10;
}

.indicator {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.indicator::before {
  content: '';
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.35);
  transition: var(--transition);
}

.indicator.active::before {
  width: 32px;
  border-radius: 5px;
  background: #fff;
}

/* 上一張 / 下一張：左右垂直居中、透明背景 */
.hero-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 5rem;
  height: 5rem;
  padding: 0;
  border: none;
  background: transparent;
  color: #fff;
  font-size: 3.5rem;
  cursor: pointer;
  transition: var(--transition);
  filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.45));
}

.hero-nav:hover {
  color: #11e079;
  transform: translateY(-50%) scale(1.08);
}

/* Nuxt Icon 以 Iconify CSS（span.iconify）渲染，尺寸需直接設定在 span 上 */
.hero-nav :deep(.iconify) {
  width: 3.5rem;
  height: 3.5rem;
}

.hero-nav--prev {
  left: 16px;
}

.hero-nav--next {
  right: 16px;
}

/* 首頁左側固定快捷邊欄（left 8px + 寬 88px）於 ≥1440px 出現，讓「上一張」避開它 */
@media (min-width: 1440px) {
  .hero-nav--prev {
    left: 112px;
  }
}

.search-panel {
  /* 保持在文档流内，位于 banner 下方，不再遮挡轮播图内容 */
  position: relative;
  z-index: 20;
  margin: 24px auto 0;
}

@media (max-width: 768px) {
  /* 移動端：海報比例極寬（約 3.2–3.7:1），改用「模糊底圖填滿 + 前景 contain 完整顯示」，
     避免 16:9 cover 把左右兩側內容裁掉 */
  .hero-slides {
    aspect-ratio: 2.4 / 1;
  }

  .slide__bg {
    display: block;
    filter: blur(18px);
    transform: scale(1.15);
  }

  .slide__img {
    object-fit: contain;
    object-position: center;
  }

  .indicators {
    bottom: 12px;
    gap: 6px;
  }

  .indicator {
    width: 44px;
    height: 44px;
  }

  .indicator::before {
    width: 8px;
    height: 8px;
  }

  .indicator.active::before {
    width: 24px;
  }

  .hero-nav {
    width: 3rem;
    height: 3rem;
    font-size: 1.75rem;
  }

  .hero-nav :deep(.iconify) {
    width: 1.75rem;
    height: 1.75rem;
  }

  .hero-nav--prev {
    left: 4px;
  }

  .hero-nav--next {
    right: 4px;
  }

  .search-panel {
    margin-top: 16px;
  }
}
</style>
