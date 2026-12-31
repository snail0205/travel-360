<script setup lang="ts">
/**
 * 內容與實體規則：4 類內容模型的索引開關、Schema、SEO 模板與 AI Citation Snippet。
 */
import {
  SEO_CONTENT_TYPES,
  SEO_SCHEMA_OPTIONS,
  SEO_TOKEN_LABELS,
  renderSeoTemplate,
  seoTokens,
  type SeoConfig,
  type SeoContentTypeKey
} from '~~/shared/cms/seo'

const props = defineProps<{
  config: SeoConfig
  siteUrl: string
}>()

const activeType = ref<SeoContentTypeKey>('guides')

const SAMPLE_SLUGS: Record<SeoContentTypeKey, string> = {
  guides: 'guangzhou-3-days',
  faqs: 'home-return-permit',
  products: 'gz-chimelong-3d',
  taxonomies: 'guangzhou'
}

const activeMeta = computed(
  () => SEO_CONTENT_TYPES.find(item => item.key === activeType.value) ?? SEO_CONTENT_TYPES[0]!
)

const rule = computed(() => props.config.contentTypes[activeType.value])

/** 模板可用變數：頁面只顯示中文名膠囊，不顯示 %%key%% */
const entityTokens = seoTokens([
  'title',
  'sep',
  'sitename',
  'destination',
  'duration',
  'transit_time',
  'price_hkd',
  'excerpt',
  'term_title',
  'short_answer',
  'currentyear',
  'slug'
])
const snippetTokens = seoTokens([
  'destination',
  'duration',
  'transit_time',
  'price_hkd',
  'excerpt',
  'short_answer',
  'term_title'
])
/** 提示行文字：以中文名列出可用變數 */
const snippetTokenText = snippetTokens.map(token => token.label).join('、')

/** URL 前綴拆成固定段與變數（如 /guide/ + 文章代稱），頁面不顯示 %%slug%% */
const urlPrefix = computed(() => {
  const raw = activeMeta.value.urlPrefix
  const index = raw.indexOf('%%')
  return index === -1
    ? { fixed: raw, token: '' }
    : { fixed: raw.slice(0, index), token: raw.slice(index).replace(/%%/g, '') }
})

function tokenLabel(key: string): string {
  return SEO_TOKEN_LABELS[key] ?? key
}

const origin = computed(() => {
  try {
    return new URL(props.siteUrl).origin
  } catch {
    return 'https://www.t360.com.hk'
  }
})

const previewUrl = computed(
  () => `${origin.value}${activeMeta.value.urlPrefix.replace('%%slug%%', SAMPLE_SLUGS[activeType.value])}`
)

const templateVars = computed(() => {
  const sample = activeMeta.value.sample
  return {
    title: sample.title,
    destination: sample.destination,
    duration: sample.duration,
    transit_time: sample.transitTime,
    price_hkd: sample.priceHkd,
    excerpt: sample.excerpt,
    term_title: sample.termTitle,
    short_answer: sample.shortAnswer,
    currentyear: String(new Date().getFullYear()),
    sitename: props.config.basics.siteName.trim() || '旅遊360'
  }
})

const previewTitle = computed(() =>
  renderSeoTemplate(rule.value.titleTemplate, templateVars.value) || '（尚未設定 SEO 標題模板）'
)
const previewDesc = computed(() =>
  renderSeoTemplate(rule.value.descriptionTemplate, templateVars.value) || '（尚未設定 Meta 描述模板）'
)
const previewSnippet = computed(() =>
  renderSeoTemplate(rule.value.citationSnippet, templateVars.value) || '（尚未設定 AI 引用摘要）'
)

const snippetEnabled = computed(() => rule.value.citationSnippet.trim().length > 0)
</script>

<template>
  <section class="seo-page">
    <div class="seo-title-row">
      <div class="seo-title-group">
        <h1 class="seo-h1">內容與實體規則</h1>
      </div>
      <span class="seo-domain">
        {{ urlPrefix.fixed }}<span v-if="urlPrefix.token" class="seo-tpl-chip">{{ tokenLabel(urlPrefix.token) }}</span>
      </span>
    </div>

    <div class="seo-subtabs" role="tablist" aria-label="內容類型">
      <button
        v-for="item in SEO_CONTENT_TYPES"
        :key="item.key"
        type="button"
        role="tab"
        class="seo-subtab"
        :class="{ 'is-active': activeType === item.key }"
        :aria-selected="activeType === item.key"
        @click="activeType = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="seo-split">
      <div class="seo-split-main">
        <div class="seo-h2-row">
          <h2 class="seo-h2">{{ activeMeta.panelTitle }}</h2>
          <span class="seo-domain">
            {{ urlPrefix.fixed }}<span v-if="urlPrefix.token" class="seo-tpl-chip">{{ tokenLabel(urlPrefix.token) }}</span>
          </span>
        </div>

        <div class="seo-check-list">
          <label class="seo-check-row">
            <span>允許搜尋引擎索引此類內容 (index)</span>
            <input v-model="config.contentTypes[activeType].index" class="seo-checkbox" type="checkbox" />
          </label>
        </div>

        <div class="seo-field">
          <label class="seo-label" :for="`seo-ct-schema-${activeType}`">Schema 類型</label>
          <select
            :id="`seo-ct-schema-${activeType}`"
            v-model="config.contentTypes[activeType].schema"
            class="seo-select"
          >
            <option v-for="option in SEO_SCHEMA_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>

        <div class="seo-field">
          <label class="seo-label" :for="`seo-ct-title-${activeType}`">SEO 標題模板</label>
          <SeoTemplateField
            :id="`seo-ct-title-${activeType}`"
            v-model="config.contentTypes[activeType].titleTemplate"
            :tokens="entityTokens"
            placeholder="例：頁面標題 - 目的地旅遊攻略（年份）"
          />
        </div>

        <div class="seo-field">
          <label class="seo-label" :for="`seo-ct-desc-${activeType}`">Meta 描述模板</label>
          <SeoTemplateField
            :id="`seo-ct-desc-${activeType}`"
            v-model="config.contentTypes[activeType].descriptionTemplate"
            :tokens="entityTokens"
            multiline
            placeholder="例：摘要 查看旅遊360 最新整理的內容"
          />
        </div>

        <div class="seo-section seo-section--divided">
          <div class="seo-label-row">
            <label class="seo-label" :for="`seo-ct-snippet-${activeType}`">
              AI Citation Snippet（GEO 可引用結構化摘要規則）
            </label>
            <span class="seo-status" :class="snippetEnabled ? 'is-ok' : 'is-muted'">
              <i class="seo-dot" :class="snippetEnabled ? 'is-ok' : 'is-muted'"></i>
              {{ snippetEnabled ? '已啟用' : '未啟用' }}
            </span>
          </div>
          <SeoTemplateField
            :id="`seo-ct-snippet-${activeType}`"
            v-model="config.contentTypes[activeType].citationSnippet"
            :tokens="snippetTokens"
            multiline
            placeholder="例：【核心結論】目的地 適合 天數 遊覽，參考預算 參考價格。"
          />
          <p class="seo-hint">可用變數：{{ snippetTokenText }}。</p>
        </div>
      </div>

      <div class="seo-split-rail">
        <h2 class="seo-h2">SERP 與 AI 摘要預覽</h2>
        <div class="seo-serp-box">
          <div class="seo-serp-url">{{ previewUrl }}</div>
          <div class="seo-serp-title">{{ previewTitle }}</div>
          <div class="seo-serp-desc">{{ previewDesc }}</div>
        </div>
        <div class="seo-box">
          <div class="seo-box-label">Perplexity / AI Overview 引用塊</div>
          <p class="seo-snippet-text">{{ previewSnippet }}</p>
        </div>
        <p class="seo-hint">模板使用示例資料即時渲染，僅供文案與長度參考。</p>
      </div>
    </div>
  </section>
</template>
