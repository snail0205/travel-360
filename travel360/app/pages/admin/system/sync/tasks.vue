<script setup lang="ts">
/**
 * 同步任務（/admin/system/sync/tasks）。
 * 對齊設計稿 PAGE 05：列出啟用來源的定時拉取任務、調度頻率與下次執行時間，並支援立即運行。
 * 資料直接由 sync_sources 推導（不寫死示例任務）。
 */
import { SYNC_SOURCE_TYPE_LABELS, type SyncSourceDto } from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

const sync = inject<SyncCenter>('sync-state')!

/** 僅定時來源（mysql / api）納入任務；CSV 為手動上傳，不列入定時任務。 */
const tasks = computed<SyncSourceDto[]>(() => sync.sources.value.filter(s => s.type !== 'csv'))

function dataTypeLabel(source: SyncSourceDto): string {
  const base = '旅遊產品 + 團期與報價'
  return source.type === 'api' || source.type === 'mysql' ? `${base} + 分類映射` : base
}

function frequencyLabel(source: SyncSourceDto): string {
  if (!source.frequencyMinutes) return '不定時（僅手動）'
  return `每 ${formatSyncMinutes(source.frequencyMinutes)}`
}

function nextRunAt(source: SyncSourceDto): string | null {
  if (!source.enabled || !source.frequencyMinutes || !source.lastSuccessAt) return null
  const last = new Date(source.lastSuccessAt).getTime()
  if (Number.isNaN(last)) return null
  return new Date(last + source.frequencyMinutes * 60_000).toISOString()
}

function statusOf(source: SyncSourceDto): { text: string; cls: string } {
  if (!source.enabled) return { text: '已停用', cls: 'is-idle' }
  if (source.lastStatus === 'failed') return { text: '上次失敗', cls: 'is-error' }
  if (source.lastStatus === 'rejected') return { text: '上次已拒絕', cls: 'is-warn' }
  if (source.lastStatus === 'success') return { text: '運行中', cls: 'is-ok' }
  return { text: '待首次運行', cls: 'is-idle' }
}

async function runTask(sourceId: string) {
  await sync.triggerSync(sourceId)
}
</script>

<template>
  <div class="sync-page">
    <div class="sync-page-head">
      <div>
        <h1 class="sync-page-title">同步任務</h1>
        <p class="sync-page-desc">管理定時拉取任務與隊列調度週期；調度由外部 Cron 觸發（見 /api/internal/cron/sync）。</p>
      </div>
    </div>

    <div v-if="sync.errorMessage.value" class="sync-alert sync-alert--error">{{ sync.errorMessage.value }}</div>
    <div v-else-if="sync.message.value" class="sync-alert sync-alert--ok">{{ sync.message.value }}</div>

    <section class="sync-card">
      <div class="sync-card-head">
        <h2>定時同步任務</h2>
        <NuxtLink class="sync-link" to="/admin/system/sync/connections">管理來源配置 →</NuxtLink>
      </div>

      <div v-if="sync.loading.value && !tasks.length" class="sync-empty">載入中…</div>
      <div v-else-if="!tasks.length" class="sync-empty">
        尚未配置定時同步來源。可到「系統連接」新增 MySQL / API 來源並設定同步頻率。
      </div>
      <div v-else class="sync-table-wrap">
        <table class="sync-table">
          <thead>
            <tr>
              <th>任務名稱</th>
              <th>數據類型</th>
              <th>調度頻率</th>
              <th>下次執行</th>
              <th>狀態</th>
              <th class="sync-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="source in tasks" :key="source.id">
              <td class="is-strong">
                {{ source.name }}
                <span class="sync-muted"> · {{ SYNC_SOURCE_TYPE_LABELS[source.type] || source.type }}</span>
              </td>
              <td class="sync-muted">{{ dataTypeLabel(source) }}</td>
              <td class="sync-mono">{{ frequencyLabel(source) }}</td>
              <td class="sync-mono">
                {{ nextRunAt(source) ? formatSyncDateTime(nextRunAt(source)) : '—' }}
              </td>
              <td>
                <span class="sync-status" :class="statusOf(source).cls">{{ statusOf(source).text }}</span>
              </td>
              <td class="sync-right">
                <button
                  v-if="sync.canTrigger.value"
                  class="sync-link"
                  type="button"
                  :disabled="sync.triggering.value || !source.enabled"
                  @click="runTask(source.id)"
                >
                  {{ sync.triggering.value ? '觸發中…' : '立即運行' }}
                </button>
                <span v-else class="sync-muted">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
