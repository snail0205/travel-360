<script setup lang="ts">
/**
 * 同步總覽（/admin/system/sync/overview）。
 * 對齊設計稿 PAGE 01：KPI 條 + 連線狀態 / 需關注異常 + 數據同步概覽 + 最近同步活動。
 */
import {
  SYNC_RUN_STATUS_LABELS,
  SYNC_SOURCE_TYPE_LABELS,
  type SyncOverviewDto
} from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

const sync = inject<SyncCenter>('sync-state')!

const data = ref<SyncOverviewDto | null>(null)
const loading = ref(true)
const loadError = ref('')

function apiError(err: unknown): string {
  const d = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return d?.error?.message || d?.message || '載入同步總覽失敗'
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: SyncOverviewDto }>('/api/admin/sync/overview')
    data.value = res.data
    loadError.value = ''
  } catch (err) {
    loadError.value = apiError(err)
  } finally {
    loading.value = false
  }
}

watch(
  () => sync.revision.value,
  () => {
    void load()
  }
)

onMounted(load)

// --- 衍生顯示 ---
const connection = computed(() => data.value?.connection ?? null)

const connPillClass = computed(() => {
  const status = connection.value?.status
  if (status === 'connected') return 'sync-pill--ok'
  if (status === 'error') return 'sync-pill--error'
  return 'sync-pill--muted'
})

const kpiStatusTagClass = computed(() => {
  const status = connection.value?.status
  if (status === 'connected') return 'is-ok'
  if (status === 'error') return 'is-error'
  return ''
})

/** 健康檢查結果（只採用對應目前來源的最近一次測試，避免張冠李戴） */
const healthTest = computed(() => {
  const t = sync.lastTest.value
  if (!t || !connection.value) return null
  return t.sourceId === connection.value.sourceId ? t : null
})

const healthTestLabel = computed(() => {
  if (!healthTest.value) return '健康檢查：尚未執行（點擊「測試連接」）'
  const t = healthTest.value
  const latency = t.latencyMs !== null ? `，延遲 ${t.latencyMs}ms` : ''
  return `健康檢查：${t.ok ? '通過' : '失敗'}${latency}（${formatSyncTime(t.checkedAt)}）`
})

const nextScheduleLabel = computed(() => {
  const schedule = data.value?.schedule
  if (!schedule || !schedule.frequencyMinutes) return '未設定定時同步'
  if (schedule.nextDueAt) return formatSyncTime(schedule.nextDueAt)
  return '下次定時檢查時執行'
})

const pendingTag = computed(() => {
  const k = data.value?.kpis
  if (!k) return { text: '', cls: '' }
  if (k.pendingDue > 0) return { text: '待執行', cls: 'is-warn' }
  return { text: '最新', cls: 'is-ok' }
})

const failedTag = computed(() => {
  const k = data.value?.kpis
  if (!k) return { text: '', cls: '' }
  if (k.failedCount > 0) return { text: '需處理', cls: 'is-error' }
  return { text: '無異常', cls: 'is-ok' }
})

function statusClass(status: string): string {
  if (status === 'ok') return 'is-ok'
  if (status === 'warn') return 'is-warn'
  return 'is-idle'
}

function runStatusClass(status: string): string {
  if (status === 'success') return 'is-ok'
  if (status === 'running') return 'is-idle'
  if (status === 'rejected') return 'is-warn'
  return 'is-error'
}

function runResultText(row: { status: string; inserted: number; updated: number; removed: number; errorSummary: string | null }): string {
  const label = SYNC_RUN_STATUS_LABELS[row.status] || row.status
  if (row.status === 'success') {
    const changed = row.inserted + row.updated + row.removed
    return changed > 0 ? `成功（更新 ${changed} 條）` : '成功（無變更）'
  }
  return row.errorSummary ? `${label}：${row.errorSummary}` : label
}

const typeLabel = computed(() =>
  connection.value?.sourceType ? SYNC_SOURCE_TYPE_LABELS[connection.value.sourceType] || connection.value.sourceType : '—'
)

function openError(id: string) {
  return navigateTo({ path: '/admin/system/sync/errors', query: { open: id } })
}

async function triggerFor(key: string) {
  if (key !== 'tours' && key !== 'departures') return
  await sync.triggerSync()
}
</script>

<template>
  <div class="sync-page">
    <div class="sync-page-head">
      <div>
        <div class="sync-page-title-row">
          <h1 class="sync-page-title">同步總覽</h1>
          <span v-if="connection" class="sync-pill" :class="connPillClass">
            <span class="sync-pill-dot" />
            {{ connection.statusLabel }}<template v-if="connection.sourceName"> · {{ connection.sourceName }}</template>
          </span>
        </div>
        <p class="sync-page-desc">監控 T360 CMS 與後台收客及管理系統之間的數據同步狀態。</p>
      </div>
      <div class="sync-page-meta">
        <span>下次定時同步：{{ nextScheduleLabel }}</span>
        <span>同步模式：{{ data?.schedule.modeLabel || '—' }}</span>
      </div>
    </div>

    <div v-if="loadError" class="sync-alert sync-alert--error">{{ loadError }}</div>
    <div v-if="loading && !data" class="sync-empty">載入中…</div>

    <template v-else-if="data">
      <!-- 4 欄 KPI -->
      <div class="sync-kpi-grid">
        <div class="sync-kpi">
          <span class="sync-kpi-label">系統連接狀態</span>
          <div class="sync-kpi-value-row">
            <span class="sync-kpi-value">{{ connection?.statusLabel || '—' }}</span>
            <span v-if="healthTest?.latencyMs !== null && healthTest?.latencyMs !== undefined" class="sync-kpi-tag" :class="kpiStatusTagClass">
              {{ healthTest.latencyMs }}ms
            </span>
          </div>
          <span class="sync-kpi-hint">{{ connection?.sourceName || '尚未配置同步來源' }}</span>
        </div>

        <div class="sync-kpi">
          <span class="sync-kpi-label">已同步數據記錄</span>
          <div class="sync-kpi-value-row">
            <span class="sync-kpi-value">{{ data.kpis.syncedTotal.toLocaleString() }}</span>
          </div>
          <span class="sync-kpi-hint">
            產品 {{ data.kpis.tours }} · 團期 {{ data.kpis.departures }} · 映射 {{ data.kpis.mappings }}
          </span>
        </div>

        <div class="sync-kpi">
          <span class="sync-kpi-label">待執行同步</span>
          <div class="sync-kpi-value-row">
            <span class="sync-kpi-value">{{ data.kpis.pendingDue }}</span>
            <span class="sync-kpi-tag" :class="pendingTag.cls">{{ pendingTag.text }}</span>
          </div>
          <span class="sync-kpi-hint">{{ data.kpis.pendingHint }}</span>
        </div>

        <div class="sync-kpi">
          <span class="sync-kpi-label">同步失敗記錄</span>
          <div class="sync-kpi-value-row">
            <span class="sync-kpi-value">{{ data.kpis.failedCount }}</span>
            <span class="sync-kpi-tag" :class="failedTag.cls">{{ failedTag.text }}</span>
          </div>
          <span class="sync-kpi-hint">
            嚴重 {{ data.kpis.errorStats.critical }} · 警告 {{ data.kpis.errorStats.warning }}
          </span>
        </div>
      </div>

      <!-- Section A + D：系統連接狀態 / 需關注異常 -->
      <div class="sync-grid-2">
        <section class="sync-card">
          <div class="sync-card-head">
            <h2>系統連接狀態 · {{ connection?.sourceName || '後台收客及管理系統' }}</h2>
            <div class="sync-actions-cell">
              <button class="sync-link" type="button" :disabled="sync.testing.value" @click="sync.testConnection(connection?.sourceId)">
                {{ sync.testing.value ? '測試中…' : '測試連接' }}
              </button>
              <NuxtLink class="sync-link" to="/admin/system/sync/connections">查看連接詳情 →</NuxtLink>
            </div>
          </div>
          <div class="sync-mini-grid">
            <div class="sync-mini-cell">
              <span class="sync-mini-label">環境與來源類型</span>
              <span class="sync-mini-value">{{ typeLabel }}</span>
              <span class="sync-mini-value is-mono">{{ connection?.endpoint || '尚未配置端點' }}</span>
            </div>
            <div class="sync-mini-cell">
              <span class="sync-mini-label">最近響應與健康檢查</span>
              <span class="sync-mini-value">
                {{ connection?.lastSuccessAt ? formatSyncTime(connection.lastSuccessAt) : '尚未成功同步' }}
              </span>
              <span class="sync-mini-value is-mono">{{ healthTestLabel }}</span>
            </div>
            <div class="sync-mini-cell">
              <span class="sync-mini-label">鑑權狀態（憑證已脫敏）</span>
              <span class="sync-mini-value" :class="connection?.authOk ? 'is-ok' : 'is-error'">
                {{ connection?.authLabel || '—' }}
              </span>
              <span class="sync-mini-value is-mono">僅顯示環境變數名，不回傳明文</span>
            </div>
          </div>
        </section>

        <section class="sync-card">
          <div class="sync-card-head">
            <h2>需關注異常</h2>
            <NuxtLink class="sync-link" to="/admin/system/sync/errors">
              查看全部（{{ data.kpis.errorStats.total }}）
            </NuxtLink>
          </div>
          <div v-if="data.errors.length" class="sync-attention-list">
            <button
              v-for="item in data.errors.slice(0, 3)"
              :key="item.id"
              class="sync-attention-item"
              type="button"
              @click="openError(item.id)"
            >
              <span class="sync-attention-main">
                <span class="sync-attention-dot" :class="{ 'is-critical': item.level === 'critical' }" />
                <span class="sync-attention-text">{{ item.title }}</span>
              </span>
              <span class="sync-attention-meta">{{ item.type }}</span>
            </button>
          </div>
          <div v-else class="sync-empty">目前沒有需關注的異常。</div>
        </section>
      </div>

      <!-- Section B：數據同步概覽 -->
      <section class="sync-card">
        <div class="sync-card-head">
          <h2>數據同步概覽（僅展示已接入類型）</h2>
          <span class="sync-section-note">單向拉取 · 來源為權威數據源</span>
        </div>
        <div class="sync-table-wrap">
          <table class="sync-table">
            <thead>
              <tr>
                <th>數據類型</th>
                <th>數據來源</th>
                <th>同步方向</th>
                <th>已同步記錄</th>
                <th>最後同步時間</th>
                <th>同步狀態</th>
                <th class="sync-right">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in data.dataTypes" :key="row.key">
                <td class="is-strong">{{ row.label }}</td>
                <td class="sync-mono sync-muted">{{ row.source }}</td>
                <td class="sync-muted">{{ row.direction }}</td>
                <td class="sync-mono">{{ row.count.toLocaleString() }}</td>
                <td class="sync-mono">{{ row.lastSyncAt ? formatSyncTime(row.lastSyncAt) : '—' }}</td>
                <td>
                  <span class="sync-status" :class="statusClass(row.status)">{{ row.statusLabel }}</span>
                </td>
                <td class="sync-right">
                  <span class="sync-actions-cell">
                    <template v-if="row.actionType === 'sync'">
                      <button
                        v-if="sync.canTrigger.value"
                        class="sync-link"
                        type="button"
                        :disabled="sync.triggering.value"
                        title="將同步此來源的全部已接入類型"
                        @click="triggerFor(row.key)"
                      >
                        {{ sync.triggering.value ? '同步中…' : '立即同步' }}
                      </button>
                      <NuxtLink v-if="row.actionHref" class="sync-link sync-link--muted" :to="row.actionHref">查看</NuxtLink>
                    </template>
                    <NuxtLink v-else-if="row.actionHref" class="sync-link" :to="row.actionHref">
                      {{ row.actionType === 'mapping' && row.status === 'warn' ? '處理映射' : '查看' }}
                    </NuxtLink>
                    <span v-else class="sync-muted">—</span>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Section C：最近同步活動 -->
      <section class="sync-card">
        <div class="sync-card-head">
          <h2>最近同步活動</h2>
          <NuxtLink class="sync-link" to="/admin/system/sync/logs">查看完整日誌 →</NuxtLink>
        </div>
        <div v-if="!data.recentRuns.length" class="sync-empty">
          尚無同步活動。可點擊右上角「立即同步」觸發一次同步，或到「數據同步」使用 CSV 兜底導入。
        </div>
        <div v-else class="sync-table-wrap">
          <table class="sync-table">
            <thead>
              <tr>
                <th>任務名稱</th>
                <th>來源</th>
                <th>開始時間</th>
                <th>耗時</th>
                <th>結果</th>
                <th class="sync-right">詳情</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in data.recentRuns" :key="row.id">
                <td class="is-strong">
                  {{ row.triggerMode === 'schedule' ? '定時同步' : '手動同步' }} #{{ row.id }}
                </td>
                <td class="sync-muted">{{ row.sourceName || '—' }}</td>
                <td class="sync-mono">{{ formatSyncDateTime(row.startedAt) }}</td>
                <td class="sync-mono">{{ formatSyncDuration(row.durationMs) }}</td>
                <td>
                  <span class="sync-status" :class="runStatusClass(row.status)" :title="runResultText(row)">
                    {{ runResultText(row) }}
                  </span>
                </td>
                <td class="sync-right">
                  <NuxtLink class="sync-link" :to="{ path: '/admin/system/sync/logs', query: { run: row.id } }">詳情</NuxtLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>
