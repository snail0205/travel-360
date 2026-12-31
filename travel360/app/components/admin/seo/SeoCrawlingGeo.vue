<script setup lang="ts">
/**
 * 抓取與引用監測：AI 爬蟲策略、Canonical 規則、站長驗證標籤、
 * robots.txt 即時生成與 URL 抓取規則測試器。
 */
import {
  buildRobotsText,
  countRobotsRules,
  regenerateRobots,
  type SeoConfig
} from '~~/shared/cms/seo'
import type { SeoOverview } from '~/composables/useSeoConfig'

const props = defineProps<{
  config: SeoConfig
  overview: SeoOverview | null
  siteUrl: string
}>()

const emit = defineEmits<{ toast: [message: string] }>()

type VerificationKey = keyof SeoConfig['crawling']['verifications']

const VERIFICATION_FIELDS: {
  key: VerificationKey
  label: string
  placeholder: string
}[] = [
  { key: 'gsc', label: 'Google Search Console', placeholder: '輸入 google-site-verification 驗證碼' },
  { key: 'bing', label: 'Bing Webmaster Tools', placeholder: '輸入 msvalidate.01 驗證碼' },
  { key: 'ga4', label: 'Google Analytics 4', placeholder: '輸入評估 ID，如 G-XXXXXXX' },
  { key: 'gtm', label: 'Google Tag Manager', placeholder: '輸入容器 ID，如 GTM-XXXXXX' }
]

const POLICY_LABELS: Record<string, string> = {
  all: 'Allow 全站',
  guides: '僅攻略與 FAQ',
  disallow: 'Disallow'
}

const host = computed(() => {
  try {
    return new URL(props.siteUrl).host
  } catch {
    return 'www.t360.com.hk'
  }
})

/** robots 留空時顯示系統預設生成內容，編輯後才寫入自訂文本 */
const robotsText = computed({
  get: () =>
    props.config.crawling.robots ||
    props.overview?.defaults.robotsDefault ||
    buildRobotsText(props.config.crawling.bots, props.siteUrl),
  set: (value: string) => {
    props.config.crawling.robots = value
  }
})

const allowedBots = computed(() => props.config.crawling.bots.filter(bot => bot.policy !== 'disallow'))
const rulesCount = computed(() => countRobotsRules(robotsText.value))

const verifiedFields = computed(() =>
  VERIFICATION_FIELDS.filter(item => props.config.crawling.verifications[item.key].trim().length > 0)
)

const gscVerified = computed(() => props.config.crawling.verifications.gsc.trim().length > 0)

const statusPill = computed(() => {
  const text =
    allowedBots.value.length > 0
      ? `AI 爬蟲放行中 · ${gscVerified.value ? 'GSC 已驗證' : 'GSC 未填'}`
      : 'AI 爬蟲全部封鎖'
  return { text, ok: allowedBots.value.length > 0 && gscVerified.value }
})

const testUrl = ref('/guide/guangzhou-3-days')
const testBot = ref(props.config.crawling.bots[0]?.id || 'GPTBot')
const testResult = ref<{ bot: string; allowed: boolean } | null>(null)

function onBotChange() {
  props.config.crawling.robots = regenerateRobots(props.config, props.siteUrl)
}

function resetRobots() {
  if (!window.confirm('恢復預設 robots.txt？將依當前爬蟲策略重新生成並覆蓋手動編輯內容。')) return
  props.config.crawling.robots = buildRobotsText(props.config.crawling.bots, props.siteUrl)
  emit('toast', '已恢復預設 robots.txt')
}

async function copyRobots() {
  try {
    await navigator.clipboard.writeText(robotsText.value)
    emit('toast', '已複製 robots.txt 內容')
  } catch {
    emit('toast', '複製失敗，請手動選取內容')
  }
}

function evaluateCrawl(path: string, botId: string): boolean {
  const clean = path.trim() || '/'
  if (/^\/(admin|api)(\/|$)/.test(clean)) return false
  if (/[?&](s|sort)=/.test(clean)) return false
  const bot = props.config.crawling.bots.find(item => item.id === botId)
  const policy = bot?.policy || 'all'
  if (policy === 'disallow') return false
  if (policy === 'guides') return clean.startsWith('/guide/') || clean.startsWith('/faq/')
  return true
}

function runTest() {
  testResult.value = {
    bot: testBot.value,
    allowed: evaluateCrawl(testUrl.value, testBot.value)
  }
}

onMounted(runTest)
</script>

<template>
  <section class="seo-page">
    <div class="seo-title-row">
      <div class="seo-title-group">
        <h1 class="seo-h1">抓取與引用監測</h1>
        <span class="seo-status-pill" :class="statusPill.ok ? 'is-ok' : 'is-warn'">
          <i class="seo-dot" :class="statusPill.ok ? 'is-ok' : 'is-warn'"></i>
          {{ statusPill.text }}
        </span>
      </div>
      <span class="seo-domain">{{ host }}/robots.txt</span>
    </div>

    <!-- KPI Strip -->
    <div class="seo-kpis">
      <div class="seo-kpi">
        <span class="seo-kpi-label">放行 AI 爬蟲</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ allowedBots.length }} / {{ config.crawling.bots.length }}</span>
        </div>
        <span class="seo-kpi-sub">
          {{ allowedBots.map(bot => bot.id).join(' · ') || '目前全部封鎖' }}
        </span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">robots.txt 規則</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ rulesCount }}</span>
          <span class="seo-kpi-delta seo-muted">條 Allow / Disallow</span>
        </div>
        <span class="seo-kpi-sub">由爬蟲策略即時生成，可手動微調</span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">站長驗證標籤</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ verifiedFields.length }} / 4</span>
          <span class="seo-kpi-delta" :class="verifiedFields.length === 4 ? 'is-ok' : 'is-warn'">
            {{ verifiedFields.length === 4 ? '完整' : '待補' }}
          </span>
        </div>
        <span class="seo-kpi-sub">
          {{ verifiedFields.map(item => item.label).join(' · ') || '尚未填寫任何驗證碼' }}
        </span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">Canonical 與參數過濾</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">
            {{ (config.crawling.canonicalSelf ? 1 : 0) + (config.crawling.blockParams ? 1 : 0) }} / 2
          </span>
        </div>
        <span class="seo-kpi-sub">自引用 Canonical · 屏蔽排序與追蹤參數</span>
      </div>
    </div>

    <div class="seo-split">
      <div class="seo-split-main">
        <div class="seo-section">
          <div class="seo-h2-row">
            <h2 class="seo-h2">AI 爬蟲與搜尋引擎訪問策略</h2>
            <span class="seo-mono seo-muted">即時聯動 robots.txt</span>
          </div>
          <div class="seo-table-wrap">
            <table class="seo-table">
              <thead>
                <tr>
                  <th>User-Agent</th>
                  <th>平台與用途</th>
                  <th>7 日抓取</th>
                  <th class="is-right">訪問策略</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="bot in config.crawling.bots" :key="bot.id">
                  <td><code class="seo-inline-code">{{ bot.name }}</code></td>
                  <td class="seo-muted">{{ bot.purpose }}</td>
                  <td class="seo-mono seo-muted" title="尚未接入伺服器日誌統計">—</td>
                  <td class="is-right">
                    <select
                      v-model="bot.policy"
                      class="seo-select seo-select--sm"
                      :aria-label="`${bot.id} 訪問策略`"
                      @change="onBotChange"
                    >
                      <option v-for="(label, value) in POLICY_LABELS" :key="value" :value="value">
                        {{ label }}
                      </option>
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="seo-section seo-section--divided">
          <h2 class="seo-h2">Canonical 與參數過濾規則</h2>
          <div class="seo-check-list">
            <label class="seo-check-row">
              <span>自動輸出自引用 Canonical 連結 (&lt;link rel="canonical"&gt;)</span>
              <input v-model="config.crawling.canonicalSelf" class="seo-checkbox" type="checkbox" />
            </label>
            <label class="seo-check-row">
              <span>屏蔽列表排序與追蹤參數抓取 (?sort=, ?filter=, ?utm_*)</span>
              <input v-model="config.crawling.blockParams" class="seo-checkbox" type="checkbox" />
            </label>
          </div>
        </div>

        <div class="seo-section seo-section--divided">
          <div class="seo-h2-row">
            <h2 class="seo-h2">站長工具與分析驗證標籤</h2>
            <span class="seo-muted seo-body-sm">僅部署前端驗證標籤，不拉取第三方 API</span>
          </div>
          <div class="seo-grid-2">
            <div v-for="item in VERIFICATION_FIELDS" :key="item.key" class="seo-verify-card">
              <div class="seo-verify-head">
                <span>{{ item.label }}</span>
                <span :class="config.crawling.verifications[item.key].trim() ? 'is-ok-text' : 'seo-muted'">
                  {{ config.crawling.verifications[item.key].trim() ? '已部署' : '未配置' }}
                </span>
              </div>
              <input
                v-model="config.crawling.verifications[item.key]"
                class="seo-input seo-input--sm seo-mono"
                type="text"
                maxlength="120"
                :placeholder="item.placeholder"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Right: robots.txt + tester -->
      <div class="seo-split-rail">
        <div class="seo-h2-row">
          <h2 class="seo-h2">robots.txt 即時生成</h2>
          <div class="seo-rail-actions">
            <button type="button" class="seo-link-btn" @click="copyRobots">複製</button>
            <button type="button" class="seo-link-btn seo-link-btn--muted" @click="resetRobots">恢復預設</button>
          </div>
        </div>
        <textarea
          v-model="robotsText"
          class="seo-textarea seo-textarea--mono seo-textarea--tall"
          rows="14"
          spellcheck="false"
          aria-label="robots.txt 內容"
        />

        <div class="seo-section seo-section--divided">
          <h2 class="seo-h2">URL 抓取規則測試器</h2>
          <div class="seo-field">
            <input
              v-model="testUrl"
              class="seo-input seo-mono seo-input--sm"
              type="text"
              placeholder="/guide/guangzhou-3-days"
              aria-label="測試 URL 路徑"
              @keydown.enter.prevent="runTest"
            />
          </div>
          <div class="seo-test-row">
            <select v-model="testBot" class="seo-select seo-select--sm" aria-label="選擇爬蟲">
              <option v-for="bot in config.crawling.bots" :key="bot.id" :value="bot.id">
                {{ bot.id }}
              </option>
            </select>
            <button type="button" class="seo-btn seo-btn--sm" @click="runTest">測試</button>
          </div>
          <div v-if="testResult" class="seo-test-result">
            <span class="seo-muted">{{ testResult.bot }} 抓取結果</span>
            <span class="seo-status" :class="testResult.allowed ? 'is-ok' : 'is-danger'">
              {{ testResult.allowed ? 'Allowed（允許）' : 'Disallowed（攔截）' }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
