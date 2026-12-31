<template>
  <section class="guide-section section">
    <div class="container">
      <!-- 板块头部：标题 + 延伸横线 -->
      <div class="guide-section__head">
        <h2 class="guide-section__title">{{ title }}</h2>
      </div>

      <!-- 横向滑动列表 -->
      <div class="guide-section__viewport">
        <div ref="trackEl" class="guide-section__track">
          <NuxtLink
            v-for="guide in guides"
            :key="guide.id"
            :to="`/guide/${guide.slug ?? guide.id}`"
            class="guide-card"
          >
            <div class="guide-card__cover">
              <NuxtImg
                :src="guide.imageUrl"
                :alt="guide.title"
                format="webp"
                width="360"
                height="240"
                sizes="xs:80vw sm:320px lg:360px"
                loading="lazy"
              />
            </div>
            <div class="guide-card__body">
              <h3 class="guide-card__title">{{ guide.title }}</h3>
              <p class="guide-card__summary">{{ guide.summary }}</p>
            </div>
          </NuxtLink>
        </div>

        <UButton
          v-show="!atStart"
          icon="i-lucide-chevron-left"
          color="neutral"
          variant="ghost"
          size="lg"
          aria-label="上一則攻略"
          class="guide-section__arrow guide-section__arrow--prev bg-white shadow-md"
          @click="scrollByPage(-1)"
        />
        <UButton
          v-show="!atEnd"
          icon="i-lucide-chevron-right"
          color="neutral"
          variant="ghost"
          size="lg"
          aria-label="下一則攻略"
          class="guide-section__arrow guide-section__arrow--next bg-white shadow-md"
          @click="scrollByPage(1)"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
// 只依賴卡片實際用到的欄位，內建攻略與 CMS 攻略卡片皆可傳入
defineProps<{
  title: string
  guides: { id: string; slug?: string; imageUrl: string; title: string; summary: string }[]
}>()

const trackEl = ref<HTMLElement | null>(null)
const atStart = ref(true)
const atEnd = ref(false)

function updateBounds() {
  const el = trackEl.value
  if (!el) return
  atStart.value = el.scrollLeft <= 1
  atEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
}

function scrollByPage(direction: 1 | -1) {
  const el = trackEl.value
  if (!el) return
  el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' })
}

onMounted(() => {
  updateBounds()
  trackEl.value?.addEventListener('scroll', updateBounds, { passive: true })
  window.addEventListener('resize', updateBounds)
})

onBeforeUnmount(() => {
  trackEl.value?.removeEventListener('scroll', updateBounds)
  window.removeEventListener('resize', updateBounds)
})
</script>

<style scoped>
/* 板块头部：标题右侧接一条细横线 */
.guide-section__head {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.guide-section__title {
  flex-shrink: 0;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text);
}

.guide-section__rule {
  flex: 1;
  height: 1px;
  background: var(--color-border);
}

/* 横向滑动容器 */
.guide-section__viewport {
  position: relative;
}

.guide-section__track {
  --gap: 20px;
  display: flex;
  gap: var(--gap);
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: 4px;
  /* 隐藏滚动条，改用两侧箭头翻页 */
  scrollbar-width: none;
}

.guide-section__track::-webkit-scrollbar {
  display: none;
}

/* 单个攻略卡片：一行约 3.3 张，第 4 张露出一点提示可滑動 */
.guide-card {
  flex: 0 0 calc((100% - 2 * var(--gap)) / 3.3);
  display: flex;
  flex-direction: column;
  scroll-snap-align: start;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  transition: var(--transition);
}

.guide-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-md);
}

.guide-card__cover {
  aspect-ratio: 16 / 10;
  background: #eef1f5;
}

.guide-card__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.guide-card__body {
  flex: 1;
  padding: 16px 18px 20px;
}

.guide-card__title {
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.4;
  color: var(--color-text);
}

/* 标题与摘要之间的分隔线 */
.guide-card__summary {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border-light);
  font-size: 0.8125rem;
  line-height: 1.7;
  color: var(--color-text-light);
}

/* 左右翻页箭头：只负责定位与圆形外观，颜色/阴影交给 UButton 工具类
   （variant=ghost → 深色箭头且无边框，bg-white + shadow-md → 白底柔和阴影） */
.guide-section__arrow {
  position: absolute;
  top: 50%;
  z-index: 2;
  /* 覆盖 UButton 默认的 rounded-md，做成圆形 */
  border-radius: 9999px;
  transform: translateY(-50%);
}

.guide-section__arrow--prev {
  left: -18px;
}

.guide-section__arrow--next {
  right: -18px;
}

@media (max-width: 1024px) {
  .guide-card {
    flex-basis: calc((100% - var(--gap)) / 2.2);
  }
}

@media (max-width: 640px) {
  .guide-section__title {
    font-size: 1.25rem;
  }

  .guide-card {
    flex-basis: 78%;
  }

  /* 移动端为触屏滑动，不需要箭头 */
  .guide-section__arrow {
    display: none;
  }
}
</style>
