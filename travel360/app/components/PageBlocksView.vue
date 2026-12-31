<template>
  <div class="blocks-page">
    <!-- 頁面標題：背景圖 + 深色遮罩，沿用站點 Hero 樣式 -->
    <section class="page-hero">
      <NuxtImg
        v-if="doc.heroImage"
        class="page-hero__bg"
        :src="doc.heroImage"
        :alt="doc.heroImageAlt || doc.title"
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
        <h1 class="page-title">{{ doc.title }}</h1>
        <p v-if="doc.subtitle" class="page-subtitle">{{ doc.subtitle }}</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <UBreadcrumb :items="breadcrumbItems" class="crumbs" />

        <article class="pb-article">
          <!-- 受控內容：後台入庫前已經 sanitize-html 白名單清洗 -->
          <template v-for="block in visibleBlocks" :key="block.id">
            <h2 v-if="block.type === 'heading' && block.level === 2" class="pb-h2">
              {{ block.text }}
            </h2>
            <h3 v-else-if="block.type === 'heading'" class="pb-h3">
              {{ block.text }}
            </h3>

            <div v-else-if="block.type === 'paragraph'" class="pb-html" v-html="block.html" />

            <component
              :is="block.ordered ? 'ol' : 'ul'"
              v-else-if="block.type === 'list'"
              class="pb-list"
              :class="block.ordered ? 'pb-list--ordered' : 'pb-list--bullet'"
            >
              <li v-for="(item, i) in block.items.filter(Boolean)" :key="`i-${i}`">
                {{ item }}
              </li>
            </component>

            <blockquote v-else-if="block.type === 'quote'" class="pb-quote">
              <div class="pb-html" v-html="block.html" />
              <cite v-if="block.cite" class="pb-quote__cite">— {{ block.cite }}</cite>
            </blockquote>

            <figure v-else-if="block.type === 'image' && block.url" class="pb-figure">
              <NuxtImg
                class="pb-figure__img"
                :src="block.url"
                :alt="block.alt || block.caption || doc.title"
                format="webp"
                width="1200"
                height="800"
                sizes="(max-width: 900px) 100vw, 820px"
                loading="lazy"
              />
              <figcaption v-if="block.caption" class="pb-figure__caption">
                {{ block.caption }}
              </figcaption>
            </figure>

            <div v-else-if="block.type === 'buttons'" class="pb-buttons">
              <NuxtLink
                v-for="(item, i) in block.items.filter(item => item.label && item.to)"
                :key="`btn-${i}`"
                :to="item.to"
                class="btn"
                :class="item.variant === 'secondary' ? 'btn-outline' : 'btn-primary'"
              >
                <UIcon :name="item.variant === 'secondary' ? 'i-lucide-chevron-right' : 'i-lucide-arrow-right'" />
                {{ item.label }}
              </NuxtLink>
            </div>

            <hr v-else-if="block.type === 'separator'" class="pb-separator">

            <div v-else-if="block.type === 'spacer'" class="pb-spacer" :class="`pb-spacer--${block.size}`">
              &nbsp;
            </div>
          </template>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { BlocksPageDoc, PageBlock } from '~~/shared/cms/pages'
import { isBlockEmpty } from '~~/shared/cms/page-blocks'

const props = defineProps<{ doc: BlocksPageDoc }>()

const breadcrumbItems = computed(() => [
  { label: '首頁', to: '/' },
  { label: props.doc.title || '頁面', to: `/${props.doc.slug || ''}` }
])

/** 空區塊（例如未填內容的佔位塊）不在前台渲染，避免大片空白 */
const visibleBlocks = computed<PageBlock[]>(() =>
  props.doc.blocks.filter(block => !isBlockEmpty(block))
)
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

.crumbs {
  margin-bottom: 24px;
}

/* ===== 區塊內文 ===== */
.pb-article {
  max-width: 900px;
  margin: 0 auto;
  padding: 40px 44px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.pb-h2 {
  margin-top: 32px;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.4;
  color: var(--color-text);
}

.pb-article > .pb-h2:first-child {
  margin-top: 0;
}

.pb-h3 {
  margin-top: 22px;
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--color-text);
}

.pb-html {
  margin-top: 12px;
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

/* 受控富文本正文（v-html 內容不帶 scoped 屬性，需用 :deep 命中） */
.pb-html :deep(p) {
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.pb-html :deep(p + p),
.pb-html :deep(p + ul),
.pb-html :deep(p + ol),
.pb-html :deep(ul + p),
.pb-html :deep(ol + p) {
  margin-top: 10px;
}

.pb-html :deep(ul),
.pb-html :deep(ol) {
  margin-top: 10px;
  padding-left: 22px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pb-html :deep(ul) {
  list-style: disc;
}

.pb-html :deep(ol) {
  list-style: decimal;
}

.pb-html :deep(a) {
  font-weight: 700;
  color: var(--color-primary);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.pb-html :deep(strong) {
  font-weight: 700;
  color: var(--color-text);
}

.pb-html :deep(h3) {
  margin-top: 16px;
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text);
}

.pb-list {
  margin-top: 12px;
  padding-left: 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.pb-list--bullet {
  list-style: disc;
}

.pb-list--ordered {
  list-style: decimal;
}

.pb-quote {
  margin: 22px 0 0;
  padding: 16px 22px;
  border-left: 3px solid var(--color-primary);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
  background: var(--color-primary-light, #f2f7fd);
}

.pb-quote .pb-html {
  margin-top: 0;
}

.pb-quote__cite {
  display: block;
  margin-top: 8px;
  font-size: 0.8125rem;
  font-style: normal;
  color: var(--color-text-light);
}

.pb-figure {
  margin: 24px 0 0;
}

.pb-figure__img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: var(--radius-md);
}

.pb-figure__caption {
  margin-top: 10px;
  font-size: 0.8125rem;
  text-align: center;
  color: var(--color-text-light);
}

.pb-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 24px;
}

.pb-buttons .btn :deep(.iconify) {
  width: 1.1em;
  height: 1.1em;
}

.pb-separator {
  margin: 32px 0 0;
  border: none;
  border-top: 1px solid var(--color-border);
}

.pb-spacer--sm {
  height: 12px;
}

.pb-spacer--md {
  height: 24px;
}

.pb-spacer--lg {
  height: 48px;
}

@media (max-width: 768px) {
  .page-hero {
    padding: 40px 0 30px;
  }

  .page-title {
    font-size: 1.625rem;
  }

  .page-subtitle {
    font-size: 0.875rem;
  }

  .crumbs {
    margin-bottom: 18px;
  }

  .section {
    padding: 36px 0;
  }

  .pb-article {
    padding: 26px 20px;
  }

  .pb-h2 {
    margin-top: 24px;
    font-size: 1.125rem;
  }

  .pb-h3 {
    margin-top: 18px;
    font-size: 1rem;
  }

  .pb-html,
  .pb-html :deep(p),
  .pb-list {
    font-size: 0.875rem;
    line-height: 1.9;
  }

  .pb-quote {
    padding: 14px 16px;
  }

  .pb-separator {
    margin-top: 24px;
  }
}

@media (max-width: 480px) {
  .page-hero {
    padding: 32px 0 26px;
  }

  .page-title {
    font-size: 1.5rem;
  }

  .section {
    padding: 28px 0;
  }

  .pb-article {
    padding: 22px 16px;
    border-radius: var(--radius-md);
  }

  .pb-buttons {
    flex-direction: column;
    align-items: stretch;
  }

  .pb-buttons .btn {
    justify-content: center;
  }
}
</style>
