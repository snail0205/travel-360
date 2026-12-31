<script setup lang="ts">
/**
 * SEO / GEO 總覽與體檢：KPI、配置矩陣、索引來源狀態與問題隊列。
 * 所有數字來自 /api/admin/seo/overview 的即時計算。
 */
import type { SeoConfig } from '~~/shared/cms/seo'
import type { SeoAuditIssue, SeoOverview, SeoViewKey } from '~/composables/useSeoConfig'

const props = defineProps<{
  config: SeoConfig
  overview: SeoOverview | null
  issues: SeoAuditIssue[]
  stats: { total: number; critical: number; warning: number; geo: number; issueKinds: number }
  loading: boolean
  published: boolean
}>()

const emit = defineEmits<{
  navigate: [tab: SeoViewKey, issueId?: string]
}>()

const host = computed(() => {
  const raw = props.overview?.siteUrl || ''
  try {
    return new URL(raw).host
  } catch {
    return raw.replace(/^https?:\/\//, '').replace(/\/+$/, '') || '—'
  }
})

const metrics = computed(() => props.overview?.metrics)
const counts = computed(() => props.overview?.counts)

const allowedBots = computed(() => props.config.crawling.bots.filter(b => b.policy !== 'disallow').length)

const schemaWarningText = computed(() => {
  const list = props.overview?.schemaTypes ?? []
  const bad = list.filter(item => !item.ok)
  if (!bad.length) return '4 項 Schema 欄位完整'
  return bad.map(item => `${item.label}：${item.status}`).join('；')
})

const contentConfigured = computed(() => {
  const rules = Object.values(props.config.contentTypes)
  return rules.filter(rule => rule.titleTemplate.trim().length > 0).length
})

interface MatrixRow {
  label: string
  status: 'ok' | 'warn'
  statusText: string
  desc: string
  action: string
  tab: SeoViewKey
}

const matrixRows = computed<MatrixRow[]>(() => {
  const basics = props.config.basics
  const basicsOk = !!basics.siteName.trim() && !!basics.titleTemplate.trim()
  const rulesOk = contentConfigured.value === 4
  const schema = props.config.schema
  const schemaOk = !!schema.orgName.trim() && props.config.llms.enabled
  const crawlingOk = props.config.crawling.canonicalSelf && props.config.crawling.blockParams
  const gscOk = !!props.config.crawling.verifications.gsc.trim()
  const bingOk = !!props.config.crawling.verifications.bing.trim()
  const searchOk = basics.noindexArchives
  return [
    {
      label: '基礎與 SERP 呈現',
      status: basicsOk ? 'ok' : 'warn',
      statusText: basicsOk ? '已配置' : '待配置',
      desc: `站點名稱、分隔符 (${basics.separator})、${basics.locale.replace('_', '-')} 預設 SERP 模板`,
      action: '管理',
      tab: 'serp'
    },
    {
      label: '內容與實體規則',
      status: rulesOk ? 'ok' : 'warn',
      statusText: rulesOk ? '已配置' : '部分缺失',
      desc: `攻略、產品、FAQ 與分類模板 · ${contentConfigured.value}/4 已配置`,
      action: '管理',
      tab: 'entities'
    },
    {
      label: '結構化與 GEO 源 (Schema + OG + llms.txt)',
      status: schemaOk ? 'ok' : 'warn',
      statusText: schemaOk ? '已配置' : '部分缺失',
      desc: `llms.txt ${props.config.llms.enabled ? '已啟用' : '未啟用'}；${schemaWarningText.value}`,
      action: '檢查',
      tab: 'schema'
    },
    {
      label: '抓取與引用監測 (Sitemap + 301 + AI Bots)',
      status: crawlingOk ? 'ok' : 'warn',
      statusText: crawlingOk ? '放行中' : '待配置',
      desc: `放行 AI 爬蟲 ${allowedBots.value}/${props.config.crawling.bots.length}；GSC ${gscOk ? '已驗證' : '未填'}${bingOk ? '' : '；Bing 待填'}`,
      action: '配置',
      tab: 'crawling'
    },
    {
      label: '站內搜索與 FAQ 召回',
      status: searchOk ? 'ok' : 'warn',
      statusText: searchOk ? '正常' : '待配置',
      desc: `搜尋頁 noindex ${searchOk ? '生效' : '未啟用'}；FAQ 引用摘要覆蓋 ${metrics.value?.geoPct ?? 0}%`,
      action: '查看',
      tab: 'audit'
    }
  ]
})

const severityDot: Record<SeoAuditIssue['severity'], string> = {
  critical: 'is-danger',
  warning: 'is-warn',
  geo: 'is-muted'
}

const severityLabel: Record<SeoAuditIssue['severity'], string> = {
  critical: '嚴重',
  warning: '警告',
  geo: 'GEO'
}

function openIssue(issue: SeoAuditIssue) {
  emit('navigate', 'audit', issue.id)
}
</script>

<template>
  <section class="seo-page">
    <!-- Title Row -->
    <div class="seo-title-row">
      <div class="seo-title-group">
        <h1 class="seo-h1">SEO / GEO 總覽</h1>
        <span class="seo-status-pill" :class="published ? 'is-ok' : 'is-muted'">
          <i class="seo-dot" :class="published ? 'is-ok' : 'is-muted'"></i>
          {{ published ? '已發佈 · 線上生效中' : '草稿未發佈' }}
        </span>
      </div>
      <span class="seo-domain">{{ host }} · {{ config.basics.locale.replace('_', '-') }}</span>
    </div>

    <!-- KPI Strip -->
    <div class="seo-kpis">
      <div class="seo-kpi">
        <span class="seo-kpi-label">收錄與可引用頁</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ (metrics?.indexed ?? 0).toLocaleString() }}</span>
          <span v-if="metrics?.indexedThisMonth" class="seo-kpi-delta is-ok">
            +{{ metrics.indexedThisMonth }} 本月
          </span>
        </div>
        <span class="seo-kpi-sub">攻略、產品、目的地與落地頁</span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">元資料與實體完整度</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ metrics?.metaPct ?? 0 }}%</span>
          <span class="seo-kpi-delta is-ok">{{ metrics?.metaFilled ?? 0 }} / {{ metrics?.metaTotal ?? 0 }}</span>
        </div>
        <span class="seo-kpi-sub">頁面、目的地與攻略的標題與描述完整度</span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">GEO 可引用摘要覆蓋率</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ metrics?.geoPct ?? 0 }}%</span>
        </div>
        <span class="seo-kpi-sub">
          {{ metrics?.geoFilled ?? 0 }} / {{ metrics?.geoTotal ?? 0 }} 篇攻略與 FAQ 分組
        </span>
      </div>
      <div class="seo-kpi">
        <span class="seo-kpi-label">待修復問題</span>
        <div class="seo-kpi-value-row">
          <span class="seo-kpi-value">{{ stats.total }}</span>
          <span class="seo-kpi-delta" :class="stats.critical > 0 ? 'is-danger' : 'is-ok'">
            {{ stats.critical }} 嚴重
          </span>
        </div>
        <span class="seo-kpi-sub">
          {{ stats.critical }} 嚴重 · {{ stats.warning }} 警告 · {{ stats.geo }} GEO 建議
        </span>
      </div>
    </div>

    <!-- Split Workspace -->
    <div class="seo-split">
      <!-- Left: 配置矩陣 -->
      <div class="seo-split-main">
        <div class="seo-h2-row">
          <h2 class="seo-h2">配置矩陣</h2>
          <span class="seo-mono seo-muted">SEO &amp; GEO 規則集</span>
        </div>
        <div class="seo-table-wrap">
          <table class="seo-table">
            <thead>
              <tr>
                <th>模組</th>
                <th>覆蓋 / 狀態</th>
                <th class="is-right">動作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in matrixRows" :key="row.label" class="is-hoverable">
                <td class="seo-cell-nowrap">{{ row.label }}</td>
                <td>
                  <span class="seo-status" :class="row.status === 'ok' ? 'is-ok' : 'is-warn'">
                    <i class="seo-dot" :class="row.status === 'ok' ? 'is-ok' : 'is-warn'"></i>
                    {{ row.statusText }}
                  </span>
                  <span class="seo-muted">{{ row.desc }}</span>
                </td>
                <td class="is-right">
                  <button type="button" class="seo-link-btn" @click="emit('navigate', row.tab)">
                    {{ row.action }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Right: 索引狀態 + 問題隊列 -->
      <div class="seo-split-rail">
        <div class="seo-rail-block">
          <div class="seo-h2-row">
            <h2 class="seo-h2">索引與 GEO 源狀態</h2>
            <span class="seo-status is-ok">
              <i class="seo-dot is-ok"></i>
              正常
            </span>
          </div>
          <dl class="seo-metric-list">
            <div class="seo-metric-row">
              <dt>Sitemap</dt>
              <dd>{{ (counts?.sitemapEntries ?? 0).toLocaleString() }} 條</dd>
            </div>
            <div class="seo-metric-row">
              <dt>301 規則</dt>
              <dd>{{ (counts?.redirects ?? 0).toLocaleString() }} 條</dd>
            </div>
            <div class="seo-metric-row">
              <dt>llms.txt</dt>
              <dd :class="config.llms.enabled ? 'is-ok-text' : 'is-warn-text'">
                {{ config.llms.enabled ? '已啟用' : '未啟用' }}
              </dd>
            </div>
          </dl>
          <NuxtLink class="seo-link-btn seo-inline-link" to="/admin/system/redirects">
            管理 Sitemap 與 301 <span aria-hidden="true">→</span>
          </NuxtLink>
        </div>

        <div class="seo-rail-block">
          <div class="seo-h2-row">
            <h2 class="seo-h2">問題審計隊列</h2>
            <button type="button" class="seo-link-btn" @click="emit('navigate', 'audit')">
              查看全部 ({{ stats.total }})
            </button>
          </div>

          <div v-if="loading" class="seo-empty-inline">掃描中…</div>
          <div v-else-if="!issues.length" class="seo-empty-inline">目前沒有待修復問題</div>
          <div v-else class="seo-issue-queue">
            <button
              v-for="issue in issues.slice(0, 4)"
              :key="issue.id"
              type="button"
              class="seo-issue-row"
              @click="openIssue(issue)"
            >
              <span class="seo-issue-main">
                <i class="seo-dot" :class="severityDot[issue.severity]" :aria-label="severityLabel[issue.severity]"></i>
                <span class="seo-issue-title">{{ issue.title }}</span>
              </span>
              <span class="seo-issue-count">{{ issue.count }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
