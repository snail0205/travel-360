<script setup lang="ts">
/**
 * 同步日誌（/admin/system/sync/logs）。
 * 對齊設計稿 PAGE 06：審計歷史拉取記錄（執行編號 / 時間 / 來源 / 處理·更新·失敗 / 耗時 / 結果），
 * 點「詳情」以右側抽屜顯示單次運行明細（含逐行錯誤）。
 */
import SyncDrawer from '~/components/admin/sync/SyncDrawer.vue'
import { SYNC_RUN_STATUS_LABELS, type SyncRunDetailDto, type SyncRunDto } from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

const route = useRoute()
const sync = inject<SyncCenter>('sync-state')!

const PAGE_SIZE = 20
const items = ref<SyncRunDto[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)
const loadError = ref('')

const sourceFilter = ref('')
const statusFilter = ref('')

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

function apiError(err: unknown, fallback: string): string {
  const d = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return d?.error?.message || d?.message || fallback
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: { items: SyncRunDto[]; total: number; page: number; pageSize: number } }>(
      '/api/admin/sync/runs',
      {
        query: {
          sourceId: sourceFilter.value || undefined,
          status: statusFilter.value || undefined,
          page: page.value,
          pageSize: PAGE_SIZE
        }
      }
    )
    items.value = res.data.items
    total.value = res.data.total
    loadError.value = ''
  } catch (err) {
    loadError.value = apiError(err, '載入同步日誌失敗')
  } finally {
    loading.value = false
  }
}

watch([sourceFilter, statusFilter], () => {
  page.value = 1
  void load()
})
watch(page, () => {
  void load()
})
watch(
  () => sync.revision.value,
  () => {
    void load()
  }
)

// --- 詳情抽屜 ---
const detailOpen = ref(false)
const detailLoading = ref(false)
const detail = ref<SyncRunDetailDto | null>(null)
const detailError = ref('')

async function openDetail(id: number) {
  detailOpen.value = true
  detailLoading.value = true
  detailError.value = ''
  detail.value = null
  try {
    const res = await $fetch<{ data: SyncRunDetailDto }>(`/api/admin/sync/runs/${id}`)
    detail.value = res.data
  } catch (err) {
    detailError.value = apiError(err, '載入運行詳情失敗')
  } finally {
    detailLoading.value = false
  }
}

const detailIssues = computed(() => (Array.isArray(detail.value?.errorDetail) ? (detail.value!.errorDetail as { entity?: string; rowNo?: number; field?: string; message?: string; level?: string }[]) : []))

function runResult(row: { status: string }): string {
  return SYNC_RUN_STATUS_LABELS[row.status] || row.status
}

function runClass(status: string): string {
  if (status === 'success') return 'is-ok'
  if (status === 'running') return 'is-idle'
  if (status === 'rejected') return 'is-warn'
  return 'is-error'
}

onMounted(async () => {
  await load()
  const runParam = route.query.run
  const runId = typeof runParam === 'string' ? Number(runParam) : NaN
  if (Number.isInteger(runId) && runId > 0) void openDetail(runId)
})
</script>

<template>
  <div class="sync-page">
    <div class="sync-page-head">
      <div>
        <h1 class="sync-page-title">同步日誌</h1>
        <p class="sync-page-desc">審計歷史 API / 視圖拉取記錄、處理條數與耗時。</p>
      </div>
    </div>

    <section class="sync-card">
      <div class="sync-card-head">
        <h2>運行記錄</h2>
        <div class="sync-toolbar">
          <select v-model="sourceFilter" class="sync-select" aria-label="依來源篩選">
            <option value="">全部來源</option>
            <option v-for="s in sync.sources.value" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
          <select v-model="statusFilter" class="sync-select" aria-label="依狀態篩選">
            <option value="">全部狀態</option>
            <option value="success">成功</option>
            <option value="failed">失敗</option>
            <option value="rejected">已拒絕</option>
            <option value="running">進行中</option>
          </select>
        </div>
      </div>

      <div v-if="loadError" class="sync-alert sync-alert--error">{{ loadError }}</div>
      <div v-else-if="loading && !items.length" class="sync-empty">載入中…</div>
      <div v-else-if="!items.length" class="sync-empty">
        尚無同步記錄。可到「數據同步」觸發一次同步或使用 CSV 導入。
      </div>
      <template v-else>
        <div class="sync-table-wrap">
          <table class="sync-table">
            <thead>
              <tr>
                <th>執行編號</th>
                <th>時間</th>
                <th>來源 / 觸發</th>
                <th>讀取 / 變更 / 失敗</th>
                <th>耗時</th>
                <th class="sync-right">結果</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="run in items" :key="run.id">
                <td class="sync-mono">#{{ run.id }}</td>
                <td class="sync-mono">{{ formatSyncDateTime(run.startedAt) }}</td>
                <td>
                  {{ run.sourceName || '—' }}
                  <span class="sync-muted"> · {{ run.triggerMode === 'schedule' ? '定時' : '手動' }}</span>
                </td>
                <td class="sync-mono">{{ run.readCount }} / {{ run.inserted + run.updated + run.removed }} / {{ run.failed }}</td>
                <td class="sync-mono">{{ formatSyncDuration(run.durationMs) }}</td>
                <td class="sync-right">
                  <span class="sync-actions-cell">
                    <span class="sync-status" :class="runClass(run.status)" :title="run.errorSummary || ''">
                      {{ runResult(run) }}
                    </span>
                    <button class="sync-link" type="button" @click="openDetail(run.id)">詳情</button>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="sync-pager">
          <span>共 {{ total.toLocaleString() }} 條 · 第 {{ page }} / {{ totalPages }} 頁</span>
          <div class="sync-pager-btns">
            <button class="sync-btn sync-btn--sm" type="button" :disabled="page <= 1" @click="page -= 1">上一頁</button>
            <button class="sync-btn sync-btn--sm" type="button" :disabled="page >= totalPages" @click="page += 1">下一頁</button>
          </div>
        </div>
      </template>
    </section>

    <SyncDrawer :open="detailOpen" title="同步運行詳情" @close="detailOpen = false">
      <div v-if="detailLoading" class="sync-hint">載入中…</div>
      <div v-else-if="detailError" class="sync-alert sync-alert--error">{{ detailError }}</div>
      <template v-else-if="detail">
        <div class="sync-drawer-code">RUN-{{ detail.id }}</div>
        <div class="sync-detail-grid">
          <div><span>來源</span><b>{{ detail.sourceName || '—' }}</b></div>
          <div><span>觸發方式</span><b>{{ detail.triggerMode === 'schedule' ? '定時' : '手動' }}</b></div>
          <div><span>狀態</span><b>{{ runResult(detail) }}</b></div>
          <div><span>開始時間</span><b>{{ formatSyncDateTime(detail.startedAt) }}</b></div>
          <div><span>結束時間</span><b>{{ formatSyncDateTime(detail.finishedAt) }}</b></div>
          <div><span>耗時</span><b>{{ formatSyncDuration(detail.durationMs) }}</b></div>
          <div><span>讀取條數</span><b>{{ detail.readCount }}</b></div>
          <div><span>新增 / 更新 / 下架</span><b>{{ detail.inserted }} / {{ detail.updated }} / {{ detail.removed }}</b></div>
          <div><span>失敗行數</span><b>{{ detail.failed }}</b></div>
        </div>

        <div v-if="detail.errorSummary" class="sync-drawer-box">
          <div class="sync-drawer-box-title">錯誤摘要</div>
          {{ detail.errorSummary }}
        </div>

        <div v-if="detailIssues.length" class="sync-drawer-box">
          <div class="sync-drawer-box-title">逐行明細（{{ detailIssues.length }} 條）</div>
          <ul class="sync-issue-list">
            <li
              v-for="(issue, i) in detailIssues.slice(0, 100)"
              :key="i"
              :class="{ 'is-error': issue.level === 'error' }"
            >
              [{{ issue.entity || 'row' }} 第 {{ issue.rowNo ?? 0 }} 行]
              <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
            </li>
          </ul>
        </div>
        <div v-else-if="!detail.errorSummary" class="sync-hint">本次運行沒有異常明細。</div>
      </template>

      <template #footer>
        <button class="sync-btn" type="button" @click="detailOpen = false">關閉</button>
        <button
          v-if="sync.canTrigger.value"
          class="sync-btn sync-btn--primary"
          type="button"
          :disabled="sync.triggering.value"
          @click="sync.triggerSync(detail?.sourceId ?? null)"
        >
          {{ sync.triggering.value ? '同步中…' : '重試拉取' }}
        </button>
      </template>
    </SyncDrawer>
  </div>
</template>
