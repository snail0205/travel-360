<script setup lang="ts">
/**
 * 基礎與 SERP 呈現：站點識別、標題分隔符、首頁標題描述與即時 SERP 預覽。
 */
import {
  SEO_LOCALES,
  SEO_SEPARATORS,
  renderSeoTemplate,
  seoTokens,
  type SeoConfig
} from '~~/shared/cms/seo'

const props = defineProps<{
  config: SeoConfig
  siteUrl: string
}>()

const serpMode = ref<'desktop' | 'mobile'>('desktop')

/** 標題模板可用變數：界面只顯示中文名，點擊才插入 %%key%% */
const TITLE_TOKENS = seoTokens(['title', 'sep', 'sitename'])

const origin = computed(() => {
  try {
    return new URL(props.siteUrl).origin
  } catch {
    return 'https://www.t360.com.hk'
  }
})

const displayUrl = computed(() => {
  try {
    return `${new URL(props.siteUrl).host}/`
  } catch {
    return 'www.t360.com.hk/'
  }
})

const homeTitleCount = computed(() => props.config.basics.homeTitle.length)
const homeDescCount = computed(() => props.config.basics.homeDescription.length)

const previewTitle = computed(
  () => props.config.basics.homeTitle.trim() || '（尚未填寫首頁 SEO 標題）'
)
const previewDescription = computed(
  () => props.config.basics.homeDescription.trim() || '（尚未填寫首頁 Meta 描述）'
)

const innerTitle = computed(() => {
  const vars = {
    title: '廣州三日兩夜高鐵自由行攻略',
    sep: props.config.basics.separator || '|',
    sitename: props.config.basics.siteName.trim() || '旅遊360'
  }
  return renderSeoTemplate(
    props.config.basics.titleTemplate.trim() || '%%title%% %%sep%% %%sitename%%',
    vars
  )
})

function appendToken(key: string) {
  const token = `%%${key}%%`
  const current = props.config.basics.titleTemplate
  props.config.basics.titleTemplate = (current ? `${current} ${token}` : token).replace(/\s+/g, ' ').trim()
}

function selectSeparator(sep: string) {
  props.config.basics.separator = sep
}
</script>

<template>
  <section class="seo-page">
    <div class="seo-title-row">
      <div class="seo-title-group">
        <h1 class="seo-h1">基礎與 SERP 呈現</h1>
        <span class="seo-domain">{{ config.basics.locale.replace('_', '-') }} · 標題模板與搜尋外觀</span>
      </div>
      <div class="seo-seg" role="group" aria-label="SERP 預覽裝置">
        <button
          type="button"
          class="seo-seg-btn"
          :class="{ 'is-active': serpMode === 'desktop' }"
          @click="serpMode = 'desktop'"
        >
          桌面端 SERP
        </button>
        <button
          type="button"
          class="seo-seg-btn"
          :class="{ 'is-active': serpMode === 'mobile' }"
          @click="serpMode = 'mobile'"
        >
          行動端 SERP
        </button>
      </div>
    </div>

    <div class="seo-split">
      <div class="seo-split-main">
        <div class="seo-section">
          <h2 class="seo-h2">全站識別與分隔符</h2>
          <div class="seo-grid-2">
            <div class="seo-field">
              <label class="seo-label" for="seo-basics-sitename">網站品牌名稱</label>
              <input
                id="seo-basics-sitename"
                v-model="config.basics.siteName"
                class="seo-input"
                type="text"
                maxlength="80"
                placeholder="如 旅遊360 Travel 360"
              />
            </div>
            <div class="seo-field">
              <label class="seo-label" for="seo-basics-locale">主要語言區域 (hreflang)</label>
              <select id="seo-basics-locale" v-model="config.basics.locale" class="seo-select">
                <option v-for="item in SEO_LOCALES" :key="item.value" :value="item.value">
                  {{ item.label }}
                </option>
              </select>
            </div>
          </div>

          <div class="seo-field">
            <span class="seo-label">標題分隔符</span>
            <div class="seo-sep-row">
              <button
                v-for="sep in SEO_SEPARATORS"
                :key="sep"
                type="button"
                class="seo-sep-btn"
                :class="{ 'is-active': config.basics.separator === sep }"
                @click="selectSeparator(sep)"
              >
                {{ sep }}
              </button>
            </div>
          </div>

          <div class="seo-field">
            <label class="seo-label" for="seo-title-template">默認標題模板</label>
            <SeoTemplateField
              id="seo-title-template"
              v-model="config.basics.titleTemplate"
              :tokens="TITLE_TOKENS"
              placeholder="例：頁面標題 分隔符 網站品牌名稱"
            />
            <div class="seo-token-bar">
              <span class="seo-token-bar-label">插入變數</span>
              <button
                v-for="token in TITLE_TOKENS"
                :key="token.key"
                type="button"
                class="seo-token-chip"
                @click="appendToken(token.key)"
              >
                {{ token.label }}
              </button>
            </div>
          </div>
        </div>

        <div class="seo-section seo-section--divided">
          <h2 class="seo-h2">首頁搜尋外觀與歸檔規則</h2>
          <div class="seo-field">
            <div class="seo-label-row">
              <label class="seo-label" for="seo-home-title">首頁 SEO 標題</label>
              <span class="seo-field-count" :class="{ 'is-warn': homeTitleCount > 60 }">
                {{ homeTitleCount }} / 60 字
              </span>
            </div>
            <input
              id="seo-home-title"
              v-model="config.basics.homeTitle"
              class="seo-input"
              type="text"
              maxlength="120"
            />
          </div>
          <div class="seo-field">
            <div class="seo-label-row">
              <label class="seo-label" for="seo-home-desc">首頁 Meta 描述</label>
              <span class="seo-field-count" :class="{ 'is-warn': homeDescCount > 160 }">
                {{ homeDescCount }} / 160 字
              </span>
            </div>
            <textarea
              id="seo-home-desc"
              v-model="config.basics.homeDescription"
              class="seo-textarea"
              rows="2"
              maxlength="300"
            />
          </div>

          <div class="seo-check-list">
            <label class="seo-check-row">
              <span>啟用麵包屑導航結構化路徑 (Breadcrumbs)</span>
              <input v-model="config.basics.breadcrumbs" class="seo-checkbox" type="checkbox" />
            </label>
            <label class="seo-check-row">
              <span>站內搜索與日期／作者歸檔頁預設 noindex</span>
              <input v-model="config.basics.noindexArchives" class="seo-checkbox" type="checkbox" />
            </label>
          </div>
        </div>
      </div>

      <!-- SERP Preview Rail -->
      <div class="seo-split-rail">
        <h2 class="seo-h2">Google SERP 即時預覽</h2>
        <div class="seo-serp-box" :class="{ 'is-mobile': serpMode === 'mobile' }">
          <div class="seo-serp-url">{{ displayUrl }}</div>
          <div class="seo-serp-title">{{ previewTitle }}</div>
          <div class="seo-serp-desc">{{ previewDescription }}</div>
        </div>

        <div class="seo-box">
          <div class="seo-box-label">內頁模板示例</div>
          <div class="seo-serp-title seo-serp-title--inner">{{ innerTitle }}</div>
        </div>
        <p class="seo-hint">
          預覽使用當前模板與示例頁名即時渲染；實際輸出以搜尋引擎為準。站點來源：{{ origin }}
        </p>
      </div>
    </div>
  </section>
</template>
