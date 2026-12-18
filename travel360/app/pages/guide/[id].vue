<template>
  <div v-if="guide" class="guide-detail">
    <div class="container">
      <!-- 面包屑 -->
      <UBreadcrumb :items="items" />

      <div class="guide-layout">
        <!-- 正文 -->
        <article class="article">
          <header class="article__head">
            <h1 class="article__title" style="margin-top: 20px;">{{ guide.title }}</h1>
            <p class="article__summary">{{ guide.summary }}</p>

            <div class="article__tags">
              <span v-for="tag in guide.tags" :key="tag" class="article__tag">#{{ tag }}</span>
            </div>

            <!-- 作者信息 -->
            <div class="author">
                <UAvatar src="https://github.com/benjamincanac.png" size="xl" loading="lazy"/>
              <div class="author__info">
                <div class="author__name">{{ guideAuthor.name }}</div>
                <p class="author__bio">
                  {{ guideAuthor.bio }}自 {{ guideAuthor.since }} 起持續分享出行經驗，已發佈內容 {{ guideAuthor.posts }} 篇。發布日期：{{ guide.publishedAt }}
                </p>
              </div>
              <UButton
                :icon="collected ? 'i-lucide-bookmark-check' : 'i-lucide-bookmark'"
                :label="collected ? '已收藏' : '收藏'"
                color="neutral"
                variant="outline"
                @click="collected = !collected"
              />
            </div>

            <div class="article__hero">
              <img :src="guide.imageUrl" :alt="guide.title" />
            </div>
          </header>

          <!-- 导语 -->
          <div class="article__lead">
            <p v-for="(text, i) in guide.lead" :key="i">{{ text }}</p>
          </div>

          <!-- 正文章节 -->
          <section
            v-for="(section, si) in guide.sections"
            :id="`section-${si}`"
            :key="si"
            class="article__section"
          >
            <h2 class="article__h2">{{ section.heading }}</h2>

            <template v-for="(block, bi) in section.blocks" :key="bi">
              <p v-if="block.type === 'p'" class="article__p">{{ block.text }}</p>

              <ul v-else-if="block.type === 'ul'" class="article__ul">
                <li v-for="item in block.items" :key="item">{{ item }}</li>
              </ul>

              <figure v-else-if="block.type === 'img'" class="article__figure">
                <img :src="block.url" :alt="block.caption" loading="lazy" />
                <figcaption>{{ block.caption }}</figcaption>
              </figure>

              <div v-else-if="block.type === 'table'" class="article__table-wrap">
                <table class="article__table">
                  <thead>
                    <tr>
                      <th v-for="h in block.headers" :key="h">{{ h }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, ri) in block.rows" :key="ri">
                      <td v-for="(cell, ci) in row" :key="ci">{{ cell }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p v-else-if="block.type === 'source'" class="article__source">
                資料來源：{{ block.text }}
              </p>
            </template>
          </section>

          <!-- 行程规划 -->
          <section v-if="guide.itinerary?.length" class="article__section">
            <h2 class="article__h2">行程規劃：{{ relatedTour?.title ?? guide.title }}</h2>

            <p v-if="guide.spots?.length" class="article__spots">
              <strong>遊玩景點：</strong>{{ guide.spots.join('、') }}
            </p>

            <div class="itinerary">
              <div v-for="day in guide.itinerary" :key="day.day" class="itinerary__item">
                <span class="itinerary__day">Day {{ day.day }}</span>
                <p class="itinerary__text">{{ day.text }}</p>
              </div>
            </div>
          </section>

          <!-- 常见问题 -->
          <section v-if="guide.faqs.length" class="article__section">
            <h2 class="article__h2">常見問題解答</h2>
            <UAccordion :items="faqs" default-value="0" class="faq" />
          </section>
        </article>

        <!-- 侧栏：内容目录 + 报名入口 -->
        <aside class="sidebar">
          <nav class="toc">
            <h3 class="toc__title">內容目錄</h3>
            <ul class="toc__list">
              <li v-for="(section, si) in guide.sections" :key="si">
                <a
                  :href="`#section-${si}`"
                  class="toc__link"
                  :class="{ 'toc__link--active': activeSection === si }"
                  @click.prevent="scrollToSection(si)"
                >
                  {{ section.heading }}
                </a>
              </li>
            </ul>
          </nav>

          <div class="cta">
            <UIcon name="i-lucide-message-circle" class="cta__watermark" />
            <div class="cta__inner">
              <h3 class="cta__title">立即報團出發！</h3>
              <p class="cta__text">假期唔等人！WhatsApp報名，專人即刻幫你搞掂！</p>
              <UButton
                to="https://api.whatsapp.com/send/?phone=85268278191"
                target="_blank"
                rel="noopener"
                icon="i-lucide-message-circle"
                label="WhatsApp即刻出發"
                color="success"
                block
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>

  <!-- 未找到 -->
  <div v-else class="not-found">
    <div class="container">
      <h1>攻略不存在</h1>
      <NuxtLink to="/" class="btn btn-primary">返回首頁</NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getGuideById, getTourById, guideAuthor } from '~/data/tours'
import type { BreadcrumbItem, AccordionItem } from '@nuxt/ui'

const items = computed<BreadcrumbItem[]>(() => [
  { label: '首頁', to: '/' },
  { label: '旅遊攻略', to: '/#guides' },
  { label: guide.value?.title ?? '攻略詳情' }
])

const route = useRoute()
const guideId = computed(() => route.params.id as string)
const guide = computed(() => getGuideById(guideId.value))

// 文中提到的关联产品，用于侧栏推荐与「行程规划」标题
const relatedTour = computed(() => {
  const ids = guide.value?.relatedTourIds
  return ids?.length ? getTourById(ids[0]!) : undefined
})

const collected = ref(false)

// 常見問題：交给 Nuxt UI 的 Accordion 渲染
const faqs = computed<AccordionItem[]>(() =>
  (guide.value?.faqs ?? []).map((faq, i) => ({
    label: `${i + 1}.${faq.q}`,
    content: faq.a
  }))
)

// 目錄高亮：跟随滚动定位当前章节
const activeSection = ref(0)

function scrollToSection(index: number) {
  const el = document.getElementById(`section-${index}`)
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY - 100
  window.scrollTo({ top, behavior: 'smooth' })
  activeSection.value = index
}

function updateActiveSection() {
  const sections = guide.value?.sections ?? []
  let current = 0
  sections.forEach((_, i) => {
    const el = document.getElementById(`section-${i}`)
    if (el && el.getBoundingClientRect().top <= 140) current = i
  })
  activeSection.value = current
}

onMounted(() => {
  updateActiveSection()
  window.addEventListener('scroll', updateActiveSection, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateActiveSection)
})

// 切换攻略时重置目录状态
watch(guideId, async () => {
  await nextTick()
  activeSection.value = 0
  updateActiveSection()
})

useHead(() => ({
  title: guide.value ? `${guide.value.title} | 旅遊360 旅遊攻略` : '攻略不存在'
}))
</script>

<style scoped>
.guide-detail {
  padding: 20px 0 64px;
}

/* 面包屑 */
.crumbs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 20px 0;
  font-size: 0.875rem;
  color: var(--color-text-muted);
}

.crumbs a:hover {
  color: var(--color-primary);
}

.crumbs__current {
  color: var(--color-text);
}

/* 两栏布局 */
.guide-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 24px;
  align-items: start;
}

/* 正文不用白色卡片，直接叠在页面底色上 */
.article {
  min-width: 0;
}

/* 文章头部 */
.article__title {
  font-size: 1.875rem;
  font-weight: 800;
  line-height: 1.35;
  color: var(--color-text);
}

.article__summary {
  margin-top: 12px;
  font-size: 0.9375rem;
  line-height: 1.8;
  color: var(--color-text-light);
}

.article__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
}

.article__tag {
  padding: 4px 10px;
  border-radius: 20px;
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-size: 0.75rem;
  font-weight: 500;
}

/* 作者信息 */
.author {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 22px;
  padding: 16px 18px;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  background: #fafbfd;
}

.author__avatar {
  flex-shrink: 0;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-size: 1.5rem;
}

.author__info {
  flex: 1;
  min-width: 0;
}

.author__name {
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--color-text);
}

.author__bio {
  margin-top: 2px;
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--color-text-muted);
}

.article__hero {
  margin-top: 22px;
  border-radius: var(--radius-md);
  overflow: hidden;
  background: #eef1f5;
}

.article__hero img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}

/* 导语 */
.article__lead {
  margin-top: 26px;
  padding: 20px 22px;
  border-left: 4px solid var(--color-primary);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
  background: #f7faff;
}

.article__lead p {
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text);
}

.article__lead p + p {
  margin-top: 12px;
}

/* 正文 */
.article__section {
  margin-top: 38px;
  padding-top: 30px;
  border-top: 1px solid var(--color-border-light);
  /* 目录跳转时避开固定头部 */
  scroll-margin-top: calc(var(--header-height) + 20px);
}

.article__h2 {
  font-size: 1.3125rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--color-text);
}

.article__p {
  margin-top: 14px;
  font-size: 0.9375rem;
  line-height: 1.95;
  color: var(--color-text);
  text-align: justify;
}

.article__ul {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.article__ul li {
  position: relative;
  padding-left: 18px;
  font-size: 0.9375rem;
  line-height: 1.85;
  color: var(--color-text);
}

.article__ul li::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 12px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-primary);
}

.article__figure {
  margin-top: 20px;
}

.article__figure img {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: var(--radius-md);
  background: #eef1f5;
}

.article__figure figcaption {
  margin-top: 8px;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--color-text-muted);
}

.article__table-wrap {
  margin-top: 18px;
  overflow-x: auto;
}

.article__table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.article__table th,
.article__table td {
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  text-align: left;
  line-height: 1.7;
}

.article__table th {
  background: #f4f7fb;
  font-weight: 700;
  color: var(--color-text);
  white-space: nowrap;
}

.article__table td {
  color: var(--color-text-light);
}

.article__source {
  margin-top: 14px;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

/* 行程规划 */
.article__spots {
  margin-top: 14px;
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  background: var(--color-bg);
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--color-text-light);
}

.article__spots strong {
  color: var(--color-text);
}

.itinerary {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.itinerary__item {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.itinerary__day {
  flex-shrink: 0;
  padding: 3px 12px;
  border-radius: 20px;
  background: var(--color-primary);
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.7;
}

.itinerary__text {
  font-size: 0.875rem;
  line-height: 1.9;
  color: var(--color-text);
}

/* 常见问题 */
.faq {
  margin-top: 8px;
}

/* 侧栏 */
.sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
  position: sticky;
  top: calc(var(--header-height) + 20px);
}

/* 内容目录 */
.toc {
  background: #fff;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  padding: 20px 16px;
}

.toc__title {
  padding: 0 8px;
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--color-text);
}

.toc__list {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.toc__link {
  display: block;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  line-height: 1.7;
  color: var(--color-text-light);
  transition: var(--transition);
}

.toc__link:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.toc__link--active {
  background: var(--color-bg);
  color: var(--color-text);
  font-weight: 700;
}

/* 立即报团出发 */
.cta {
  position: relative;
  overflow: hidden;
  padding: 20px 18px 22px;
  border-radius: var(--radius-lg);
  background: linear-gradient(135deg, #eef5ff, #e3eefc);
}

.cta__watermark {
  position: absolute;
  right: -18px;
  bottom: -26px;
  font-size: 8.25rem;
  color: #cfe0f5;
  pointer-events: none;
}

.cta__inner {
  position: relative;
  z-index: 1;
}

.cta__title {
  font-size: 1.1875rem;
  font-weight: 800;
  color: var(--color-text);
}

.cta__text {
  margin-top: 6px;
  font-size: 0.8125rem;
  line-height: 1.7;
  color: var(--color-text-light);
}

.cta__btn {
  margin-top: 14px;
}

/* 未找到 */
.not-found {
  text-align: center;
  padding: 120px 0;
}

.not-found h1 {
  font-size: 2rem;
  margin-bottom: 24px;
}

@media (max-width: 1024px) {
  .guide-layout {
    grid-template-columns: 1fr;
  }

  .article {
    padding: 28px 24px 32px;
  }

  .sidebar {
    position: static;
  }
}

@media (max-width: 640px) {
  .guide-detail {
    padding: 8px 0 48px;
  }

  .crumbs {
    padding: 12px 0;
    font-size: 0.8125rem;
  }

  /* 與容器左右對齊（沿用 .container 的 16px 內距），上下留白收斂 */
  .article {
    padding: 0 0 8px;
  }

  .article__title {
    font-size: 1.375rem;
  }

  .article__summary {
    margin-top: 10px;
    font-size: 0.875rem;
  }

  .article__tags {
    margin-top: 14px;
  }

  /* 作者列：頭像 + 資訊 + 收藏按鈕在窄螢幕自動換行 */
  .author {
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 18px;
    padding: 14px;
  }

  .article__hero {
    margin-top: 18px;
    border-radius: var(--radius-sm);
  }

  .article__lead {
    margin-top: 20px;
    padding: 16px;
  }

  .article__lead p {
    font-size: 0.875rem;
  }

  .article__section {
    margin-top: 28px;
    padding-top: 22px;
    scroll-margin-top: calc(var(--header-height-mobile) + 16px);
  }

  .article__h2 {
    font-size: 1.125rem;
  }

  .article__p,
  .article__ul li {
    font-size: 0.875rem;
  }

  .article__figure img {
    border-radius: var(--radius-sm);
  }

  /* 表格維持可橫向滾動，並縮小內距與字級 */
  .article__table {
    font-size: 0.8125rem;
  }

  .article__table th,
  .article__table td {
    padding: 10px 12px;
  }

  .article__spots {
    padding: 10px 14px;
  }

  .itinerary__item {
    gap: 10px;
  }

  .itinerary__day {
    padding: 2px 10px;
    font-size: 0.75rem;
  }

  .itinerary__text {
    font-size: 0.8125rem;
  }

  /* 側欄（目錄 / 報團）在行動端改為整寬卡片 */
  .sidebar {
    gap: 12px;
  }

  .toc {
    padding: 16px 14px;
    border-radius: var(--radius-md);
  }

  .toc__title {
    font-size: 1rem;
  }

  .cta {
    padding: 16px 14px 18px;
    border-radius: var(--radius-md);
  }

  .cta__title {
    font-size: 1.0625rem;
  }

  .cta__watermark {
    font-size: 6rem;
  }
}
</style>
