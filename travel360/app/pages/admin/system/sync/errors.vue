<script setup lang="ts">
/**
 * 異常與衝突（/admin/system/sync/errors）。
 * 對齊設計稿 PAGE 07：彙整「未映射產品類型 + 失敗 / 拒絕運行 + 校驗問題」，
 * 點「處理」以右側抽屜顯示明細與處理建議，並可一鍵跳轉到對應頁面處理。
 */
import SyncDrawer from '~/components/admin/sync/SyncDrawer.vue'
import type { SyncErrorItemDto, SyncErrorListDto } from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

const route = useRoute()
const sync = inject<SyncCenter>('sync-state')!

const items = ref<SyncErrorItemDto[]>([])
const stats = ref<SyncErrorListDto['stats'] | null>(null)
const loading = ref(true)
const loadError = ref('')

function apiError(err: unknown): string {
  const d = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return d?.error?.message || d?.message || '載入異常清單失敗'
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: SyncErrorListDto }>('/api/admin/sync/errors')
    items.value = res.data.items
    stats.value = res.data.stats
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

// --- 篩選 ---
type FilterKey = 'all' | 'critical' | 'warning' | 'mapping' | 'validation' | 'run'
const filter = ref<FilterKey>('all')

const filterOptions = computed(() => {
  const s = stats.value
  return [
    { key: 'all' as const, label: '全部', count: s?.total ?? 0 },
    { key: 'critical' as const, label: '嚴重', count: s?.critical ?? 0 },
    { key: 'warning' as const, label: '警告', count: s?.warning ?? 0 },
    { key: 'mapping' as const, label: '映射', count: s?.mapping ?? 0 },
    { key: 'validation' as const, label: '校驗', count: s?.validation ?? 0 },
    { key: 'run' as const, label: '運行', count: s?.run ?? 0 }
  ]
})

const filtered = computed(() => {
  if (filter.value === 'all') return items.value
  if (filter.value === 'critical') return items.value.filter(i => i.level === 'critical')
  if (filter.value === 'warning') return items.value.filter(i => i.level === 'warning')
  return items.value.filter(i => i.kind === filter.value)
})

// --- 抽屜 ---
const drawerOpen = ref(false)
const active = ref<SyncErrorItemDto | null>(null)

function open(item: SyncErrorItemDto) {
  active.value = item
  drawerOpen.value = true
}

function targetHref(item: SyncErrorItemDto): string {
  if (item.target === 'mapping') return '/admin/system/sync/mapping'
  if (item.target === 'data-sync') return '/admin/system/sync/data-sync'
  if (item.target === 'connections') return '/admin/system/sync/connections'
  return item.runId ? `/admin/system/sync/logs?run=${item.runId}` : '/admin/system/sync/logs'
}

function targetLabel(item: SyncErrorItemDto): string {
  if (item.target === 'mapping') return '前往數據映射'
  if (item.target === 'data-sync') return '前往數據同步'
  if (item.target === 'connections') return '前往系統連接'
  return '查看運行日誌'
}

async function retry() {
  await sync.triggerSync(active.value?.sourceId ?? null)
  drawerOpen.value = false
}

onMounted(async () => {
  await load()
  const openParam = route.query.open
  if (typeof openParam === 'string') {
    const found = items.value.find(i => i.id === openParam)
    if (found) open(found)
  }
})
</script>

<template>
  <div class="sync-page">
    <div class="sync-page-head">
      <div>
        <h1 class="sync-page-title">異常與衝突</h1>
        <p class="sync-page-desc">
          處理同步過程中因字段未映射或資料校驗不通過而攔截的記錄；未映射產品不會進入前台展示。
        </p>
      </div>
    </div>

    <div v-if="loadError" class="sync-alert sync-alert--error">{{ loadError }}</div>
    <div v-if="loading && !items.length" class="sync-empty">載入中…</div>

    <template v-else>
      <div class="sync-toolbar">
        <button
          v-for="opt in filterOptions"
          :key="opt.key"
          class="sync-btn sync-btn--sm"
          :class="{ 'sync-btn--primary': filter === opt.key }"
          type="button"
          @click="filter = opt.key"
        >
          {{ opt.label }}（{{ opt.count }}）
        </button>
      </div>

      <section class="sync-card">
        <div v-if="!filtered.length" class="sync-empty">
          {{ items.length ? '此分類下沒有異常。' : '目前沒有需關注的異常，同步狀態良好。' }}
        </div>
        <div v-else class="sync-table-wrap">
          <table class="sync-table">
            <thead>
              <tr>
                <th>級別</th>
                <th>異常類型</th>
                <th>記錄編號</th>
                <th>說明</th>
                <th class="sync-right">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in filtered" :key="item.id">
                <td>
                  <span class="sync-status" :class="item.level === 'critical' ? 'is-critical' : 'is-warning'">
                    {{ item.level === 'critical' ? '嚴重' : '警告' }}
                  </span>
                </td>
                <td>{{ item.type }}</td>
                <td class="sync-mono">{{ item.code }}</td>
                <td class="sync-muted">{{ item.message }}</td>
                <td class="sync-right">
                  <button class="sync-link" type="button" @click="open(item)">處理</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <SyncDrawer :open="drawerOpen" title="同步異常詳情" @close="drawerOpen = false">
      <template v-if="active">
        <div class="sync-drawer-code">{{ active.code }}</div>
        <h3 class="sync-drawer-title">{{ active.title }}</h3>
        <div class="sync-drawer-box">{{ active.detail }}</div>
        <div class="sync-drawer-box sync-drawer-box--tip">
          <div class="sync-drawer-box-title">處理建議</div>
          {{ active.suggestion }}
        </div>
      </template>

      <template #footer>
        <NuxtLink class="sync-btn" :to="active ? targetHref(active) : '/admin/system/sync/mapping'">
          {{ active ? targetLabel(active) : '關閉' }}
        </NuxtLink>
        <button
          v-if="sync.canTrigger.value && active?.kind === 'run'"
          class="sync-btn sync-btn--primary"
          type="button"
          :disabled="sync.triggering.value"
          @click="retry"
        >
          {{ sync.triggering.value ? '同步中…' : '重試拉取' }}
        </button>
      </template>
    </SyncDrawer>
  </div>
</template>
