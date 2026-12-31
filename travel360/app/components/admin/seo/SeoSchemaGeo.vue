<script setup lang="ts">
/**
 * 結構化與 GEO 源：TravelAgency 實體、內容 Schema 映射、llms.txt 編輯器、
 * Open Graph 分享卡與右側即時輸出（JSON-LD / WhatsApp / llms.txt）。
 */
import type { SeoConfig } from '~~/shared/cms/seo'
import type { SeoOverview } from '~/composables/useSeoConfig'

const props = defineProps<{
  config: SeoConfig
  overview: SeoOverview | null
  siteUrl: string
}>()

const emit = defineEmits<{ toast: [message: string] }>()

type MainTab = 'schema' | 'llms' | 'og'
type RailTab = 'jsonld' | 'whatsapp' | 'llms'

const activeTab = ref<MainTab>('schema')
const railTab = ref<RailTab>('jsonld')
const mediaOpen = ref(false)
const copied = ref(false)

const origin = computed(() => {
  try {
    return new URL(props.siteUrl).origin
  } catch {
    return 'https://www.t360.com.hk'
  }
})

const host = computed(() => {
  try {
    return new URL(props.siteUrl).host
  } catch {
    return 'www.t360.com.hk'
  }
})

const schemaTypes = computed(() => props.overview?.schemaTypes ?? [])

const warnings = computed<string[]>(() => {
  const list: string[] = []
  const schema = props.config.schema
  if (!schema.orgName.trim()) list.push('TravelAgency 缺少機構實體名稱 (name)')
  if (!schema.orgPhone.trim()) list.push('TravelAgency 缺少香港總部電話 (telephone)')
  if (!schema.orgAddress.trim()) list.push('TravelAgency 缺少總部地址 (streetAddress)')
  if (!schema.orgLicense.trim()) list.push('TravelAgency 缺少旅行代理商牌照 (license)')
  for (const item of schemaTypes.value) {
    if (!item.ok) list.push(`${item.label}：${item.status}`)
  }
  return list
})

/** TravelAgency 實體的 4 個必要欄位，也計入 Schema 完整率，避免與警告數量互相矛盾 */
const orgFilledCount = computed(() => {
  const schema = props.config.schema
  return [schema.orgName, schema.orgPhone, schema.orgAddress, schema.orgLicense].filter(
    value => value.trim().length > 0
  ).length
})

const mappedSchemas = computed(() => schemaTypes.value.map(item => item.schema).join(' · ') || '—')

const schemaPassPct = computed(() => {
  const list = schemaTypes.value
  const total = list.length + 4
  if (total === 0) return 100
  const ok = list.filter(item => item.ok).length + orgFilledCount.value
  return Math.round((ok / total) * 1000) / 10
})

/** 內容留空時沿用系統自動生成的 llms.txt，編輯後才寫入為自訂內容 */
const llmsText = computed({
  get: () => props.config.llms.content || props.overview?.defaults.llmsDefault || '',
  set: (value: string) => {
    props.config.llms.content = value
  }
})

const llmsUsingDefault = computed(() => !props.config.llms.content.trim())
const llmsLinks = computed(() => llmsText.value.split(/\r?\n/).filter(line => /^-\s*\[/.test(line.trim())).length)
const llmsTokens = computed(() => Math.max(0, Math.round(llmsText.value.length / 4)))

const ogFilename = computed(() => {
  const value = props.config.schema.ogImage.trim()
  if (!value) return '尚未設定分享封面'
  const clean = value.split('?')[0] ?? value
  return clean.split('/').pop() || clean
})

const jsonLdText = computed(() => {
  const schema = props.config.schema
  const obj: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'TravelAgency',
    '@id': `${origin.value}/#organization`,
    name: schema.orgName.trim() || '（未填寫機構名稱）',
    url: `${origin.value}/`
  }
  if (schema.orgLicense.trim()) obj.license = schema.orgLicense.trim()
  if (schema.orgPhone.trim()) obj.telephone = schema.orgPhone.trim()
  if (schema.orgAddress.trim()) {
    obj.address = {
      '@type': 'PostalAddress',
      streetAddress: schema.orgAddress.trim(),
      addressCountry: 'HK'
    }
  }
  return JSON.stringify(obj, null, 2)
})

function switchTab(tab: MainTab) {
  activeTab.value = tab
  if (tab === 'schema') railTab.value = 'jsonld'
  else if (tab === 'llms') railTab.value = 'llms'
  else railTab.value = 'whatsapp'
}

function onSelectMedia(url: string) {
  props.config.schema.ogImage = url
  emit('toast', '已更新默認分享封面')
}

function clearOgImage() {
  props.config.schema.ogImage = ''
  emit('toast', '已清除默認分享封面')
}

async function copyJsonLd() {
  try {
    await navigator.clipboard.writeText(jsonLdText.value)
    copied.value = true
    emit('toast', '已複製 JSON-LD 到剪貼板')
    window.setTimeout(() => {
      copied.value = false
    }, 1600)
  } catch {
    emit('toast', '複製失敗，請手動選取內容')
  }
}
</script>

<template>
  <section class="seo-page">
    <div class="seo-title-row">
      <div class="seo-title-group">
        <h1 class="seo-h1">結構化與 GEO 源</h1>
        <span class="seo-status-pill" :class="config.llms.enabled ? 'is-ok' : 'is-warn'">
          <i class="seo-dot" :class="config.llms.enabled ? 'is-ok' : 'is-warn'"></i>
          {{ config.llms.enabled ? 'llms.txt 已啟用' : 'llms.txt 未啟用' }} ·
          {{ warnings.length }} 個 Schema 警告
        </span>
      </div>
      <span class="seo-domain">{{ host }}/llms.txt</span>
    </div>

    <!-- KPI Strip -->
    <div class="seo-kpis">
      <div class="seo-kpi">
        <span class="seo-kpi-label">已映射實體類型</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ schemaTypes.length }}</span>
          <span class="seo-kpi-delta seo-muted">類</span>
        </div>
        <span class="seo-kpi-sub">{{ mappedSchemas }}</span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">Schema 欄位完整率</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ schemaPassPct }}%</span>
          <span class="seo-kpi-delta" :class="warnings.length ? 'is-warn' : 'is-ok'">
            {{ warnings.length }} 警告
          </span>
        </div>
        <span class="seo-kpi-sub">{{ warnings[0] || '4 項內容模型欄位完整' }}</span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">llms.txt 收錄條目</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ llmsLinks }}</span>
          <span class="seo-kpi-delta seo-muted">~{{ llmsTokens.toLocaleString() }} tokens</span>
        </div>
        <span class="seo-kpi-sub">
          {{ llmsUsingDefault ? '目前沿用系統自動生成內容' : '目前使用自訂 llms.txt 內容' }}
        </span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">OG / WhatsApp 覆蓋</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ overview?.coverage.ogPct ?? 0 }}%</span>
          <span class="seo-kpi-delta" :class="(overview?.coverage.ogPct ?? 0) >= 99 ? 'is-ok' : 'is-warn'">
            {{ (overview?.coverage.ogPct ?? 0) >= 99 ? '正常' : '待補' }}
          </span>
        </div>
        <span class="seo-kpi-sub">
          {{ overview?.coverage.ogCovered ?? 0 }} / {{ overview?.coverage.ogTotal ?? 0 }} 頁已配置
        </span>
      </div>
    </div>

    <div class="seo-split">
      <div class="seo-split-main">
        <!-- Mode Tabs -->
        <div class="seo-subtabs" role="tablist" aria-label="結構化與 GEO 源">
          <button
            type="button"
            role="tab"
            class="seo-subtab"
            :class="{ 'is-active': activeTab === 'schema' }"
            :aria-selected="activeTab === 'schema'"
            @click="switchTab('schema')"
          >
            Schema 實體與映射
          </button>
          <button
            type="button"
            role="tab"
            class="seo-subtab"
            :class="{ 'is-active': activeTab === 'llms' }"
            :aria-selected="activeTab === 'llms'"
            @click="switchTab('llms')"
          >
            llms.txt 編輯器
          </button>
          <button
            type="button"
            role="tab"
            class="seo-subtab"
            :class="{ 'is-active': activeTab === 'og' }"
            :aria-selected="activeTab === 'og'"
            @click="switchTab('og')"
          >
            Open Graph 與 WhatsApp
          </button>
        </div>

        <!-- TAB: Schema -->
        <div v-if="activeTab === 'schema'" class="seo-tab-panel">
          <div class="seo-section">
            <div class="seo-h2-row">
              <h2 class="seo-h2">企業知識圖譜實體 (TravelAgency)</h2>
              <span class="seo-mono seo-muted">@id: #organization</span>
            </div>
            <div class="seo-grid-2">
              <div class="seo-field">
                <label class="seo-label" for="seo-org-name">實體名稱 (name)</label>
                <input id="seo-org-name" v-model="config.schema.orgName" class="seo-input" type="text" maxlength="120" />
              </div>
              <div class="seo-field">
                <label class="seo-label" for="seo-org-license">香港旅行社牌照 (license)</label>
                <input
                  id="seo-org-license"
                  v-model="config.schema.orgLicense"
                  class="seo-input seo-mono"
                  type="text"
                  maxlength="40"
                />
              </div>
              <div class="seo-field">
                <label class="seo-label" for="seo-org-phone">香港總部電話 (telephone)</label>
                <input
                  id="seo-org-phone"
                  v-model="config.schema.orgPhone"
                  class="seo-input seo-mono"
                  type="text"
                  maxlength="40"
                />
              </div>
              <div class="seo-field">
                <label class="seo-label" for="seo-org-addr">總部地址 (streetAddress)</label>
                <input id="seo-org-addr" v-model="config.schema.orgAddress" class="seo-input" type="text" maxlength="200" />
              </div>
            </div>
          </div>

          <div class="seo-section seo-section--divided">
            <div class="seo-h2-row">
              <h2 class="seo-h2">內容類型 Schema 欄位映射</h2>
              <span class="seo-mono seo-muted">{{ schemaTypes.length || 4 }} 項模型</span>
            </div>
            <div class="seo-table-wrap">
              <table class="seo-table">
                <thead>
                  <tr>
                    <th>CMS 內容模型</th>
                    <th>Schema 類型</th>
                    <th>欄位完整度</th>
                    <th class="is-right">狀態</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in schemaTypes" :key="item.key">
                    <td class="seo-cell-nowrap">{{ item.label }}</td>
                    <td><code class="seo-inline-code">{{ item.schema }}</code></td>
                    <td class="seo-muted">{{ item.fields }}</td>
                    <td class="is-right">
                      <span class="seo-status" :class="item.ok ? 'is-ok' : 'is-warn'">
                        {{ item.status }}
                      </span>
                    </td>
                  </tr>
                  <tr v-if="!schemaTypes.length">
                    <td colspan="4" class="seo-table-empty">尚無 Schema 體檢資料</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- TAB: llms.txt -->
        <div v-else-if="activeTab === 'llms'" class="seo-tab-panel">
          <div class="seo-check-list">
            <label class="seo-check-row seo-check-row--rich">
              <span class="seo-check-text">
                <span class="seo-check-title">啟用 /llms.txt 索引文件</span>
                <span class="seo-check-desc">向 LLM 爬蟲提供結構化的香港旅遊攻略與產品目錄</span>
              </span>
              <input v-model="config.llms.enabled" class="seo-checkbox" type="checkbox" />
            </label>
            <label class="seo-check-row seo-check-row--rich">
              <span class="seo-check-text">
                <span class="seo-check-title">自動同步生成 /llms-full.txt 全文版</span>
                <span class="seo-check-desc">包含所有已發佈攻略的核心問答與價格摘要</span>
              </span>
              <input v-model="config.llms.fullEnabled" class="seo-checkbox" type="checkbox" />
            </label>
          </div>

          <div class="seo-field">
            <div class="seo-label-row">
              <label class="seo-label" for="seo-llms-editor">llms.txt 源文件 (Markdown)</label>
              <span class="seo-mono seo-muted">{{ llmsLinks }} 條連結 · ~{{ llmsTokens.toLocaleString() }} tokens</span>
            </div>
            <textarea
              id="seo-llms-editor"
              v-model="llmsText"
              class="seo-textarea seo-textarea--mono seo-textarea--tall"
              rows="12"
              spellcheck="false"
            />
            <p v-if="llmsUsingDefault" class="seo-hint">
              留空時前台沿用系統自動生成內容；直接編輯即會儲存為自訂版本。
            </p>
          </div>
        </div>

        <!-- TAB: Open Graph -->
        <div v-else class="seo-tab-panel">
          <div class="seo-field">
            <span class="seo-label">默認社交分享封面圖 (1200 × 630 px)</span>
            <div class="seo-media-box">
              <div class="seo-media-thumb">
                <img v-if="config.schema.ogImage" :src="config.schema.ogImage" alt="默認社交分享封面" />
                <span v-else class="seo-media-empty">尚未設定封面</span>
              </div>
              <div class="seo-media-info">
                <div class="seo-mono">{{ ogFilename }}</div>
                <div class="seo-media-actions">
                  <button type="button" class="seo-link-btn" @click="mediaOpen = true">從媒體庫更換封面圖</button>
                  <button
                    v-if="config.schema.ogImage"
                    type="button"
                    class="seo-link-btn seo-link-btn--muted"
                    @click="clearOgImage"
                  >
                    清除
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="seo-field">
            <label class="seo-label" for="seo-og-title">默認 og:title</label>
            <input id="seo-og-title" v-model="config.schema.ogTitle" class="seo-input" type="text" maxlength="160" />
          </div>
          <div class="seo-field">
            <label class="seo-label" for="seo-og-desc">默認 og:description</label>
            <textarea id="seo-og-desc" v-model="config.schema.ogDescription" class="seo-textarea" rows="2" maxlength="300" />
          </div>
        </div>
      </div>

      <!-- Right: Live Output Rail -->
      <div class="seo-split-rail">
        <div class="seo-h2-row">
          <h2 class="seo-h2">實時輸出與校驗</h2>
          <div class="seo-seg" role="group" aria-label="輸出預覽">
            <button type="button" class="seo-seg-btn" :class="{ 'is-active': railTab === 'jsonld' }" @click="railTab = 'jsonld'">
              JSON-LD
            </button>
            <button type="button" class="seo-seg-btn" :class="{ 'is-active': railTab === 'whatsapp' }" @click="railTab = 'whatsapp'">
              WhatsApp
            </button>
            <button type="button" class="seo-seg-btn" :class="{ 'is-active': railTab === 'llms' }" @click="railTab = 'llms'">
              llms.txt
            </button>
          </div>
        </div>

        <template v-if="railTab === 'jsonld'">
          <div class="seo-code-head">
            <span class="seo-box-label">JSON-LD 輸出</span>
            <button type="button" class="seo-link-btn" @click="copyJsonLd">
              {{ copied ? '已複製' : '複製' }}
            </button>
          </div>
          <pre class="seo-code">{{ jsonLdText }}</pre>
          <div class="seo-validation">
            <div class="seo-h2-row">
              <span class="seo-validation-title">Rich Results 校驗狀態</span>
              <span class="seo-status" :class="warnings.length ? 'is-warn' : 'is-ok'">
                {{ warnings.length ? `${warnings.length} 警告` : '全部通過' }}
              </span>
            </div>
            <div v-if="!warnings.length" class="seo-muted">TravelAgency 與內容模型欄位完整，未發現問題。</div>
            <div v-for="(item, index) in warnings" :key="index" class="seo-validation-warn">{{ item }}</div>
          </div>
        </template>

        <template v-else-if="railTab === 'whatsapp'">
          <div class="seo-wa-card">
            <div class="seo-wa-cover">
              <img v-if="config.schema.ogImage" :src="config.schema.ogImage" alt="WhatsApp 分享預覽" />
              <span v-else class="seo-media-empty">尚未設定分享封面</span>
            </div>
            <div class="seo-wa-body">
              <span class="seo-mono seo-muted">{{ host }}</span>
              <div class="seo-wa-title">{{ config.schema.ogTitle.trim() || '（未設定 og:title）' }}</div>
              <div class="seo-wa-desc">
                {{ config.schema.ogDescription.trim() || '（未設定 og:description）' }}
              </div>
            </div>
          </div>
          <p class="seo-hint">WhatsApp / 社交平台分享卡片將使用上述封面與文字。</p>
        </template>

        <template v-else>
          <div class="seo-code-head">
            <span class="seo-box-label">llms.txt 輸出預覽</span>
            <span class="seo-status" :class="config.llms.enabled ? 'is-ok' : 'is-warn'">
              {{ config.llms.enabled ? '已啟用' : '已停用' }}
            </span>
          </div>
          <pre class="seo-code seo-code--wrap">{{ llmsText || '（尚未有內容）' }}</pre>
        </template>
      </div>
    </div>

    <EditorMediaPicker v-model:open="mediaOpen" @select="onSelectMedia" />
  </section>
</template>
