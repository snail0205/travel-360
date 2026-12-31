<script setup lang="ts">
/**
 * 同步中心（/admin/system/sync/*）—— 對齊設計稿「T360 CMS — 数据同步中心」的 8 個子頁：
 *   同步總覽 / 系統連接 / 數據同步 / 數據映射 / 同步任務 / 同步日誌 / 異常與衝突 / 同步設置
 *
 * 這裡是父級工作台外殼：建立並 provide 共用狀態（useSyncCenter：權限、來源、新鮮度、
 * 觸發同步、連線測試、Toast），子頁面各自對應一條獨立路由，可從側邊欄二級選單直接進入。
 * 權限：sync.view 可查看；sync.trigger 可觸發同步；sync.csv 可 CSV 導入；settings.manage 可改設定 / 來源。
 */
import '~/assets/styles/admin-sync.css'
import { SYNC_CONNECTION_STATUS_LABELS } from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

definePageMeta({ layout: 'admin' })
useHead({ title: '同步中心 | 旅遊360 CMS' })

const route = useRoute()
const sync = useSyncCenter()
provide('sync-state', sync)

const connectionKey = computed<'connected' | 'error' | 'idle' | 'unconfigured'>(() => {
  if (!sync.activeSource.value) return 'unconfigured'
  const last = sync.activeSource.value.lastStatus
  if (last === 'success') return 'connected'
  if (last === 'failed' || last === 'rejected') return 'error'
  return 'idle'
})

const connectionLabel = computed(() => SYNC_CONNECTION_STATUS_LABELS[connectionKey.value] || connectionKey.value)

const connectionPillClass = computed(() => {
  if (connectionKey.value === 'connected') return 'sync-pill--ok'
  if (connectionKey.value === 'error') return 'sync-pill--error'
  return 'sync-pill--muted'
})

const lastSuccessLabel = computed(() => {
  const at = sync.freshness.value?.lastSuccessAt
  return at ? fmtTime(at) : '尚未成功同步'
})

function fmtTime(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('zh-HK', { hour12: false })
}

onMounted(() => {
  void sync.loadMe()
  void sync.loadBase()
})

// 進入裸路徑時導向預設子頁；放在 provide 之後以確保 provide 在同步階段完成。
if (route.path.replace(/\/+$/, '') === '/admin/system/sync') {
  await navigateTo('/admin/system/sync/overview', { replace: true })
}
</script>

<template>
  <div class="sync-app">
    <header class="sync-workbar">
      <div class="sync-workbar-left">
        <span class="sync-workbar-meta">上次成功同步：{{ lastSuccessLabel }}</span>
        <span class="sync-pill" :class="connectionPillClass">
          <span class="sync-pill-dot" />
          {{ connectionLabel }}<template v-if="sync.activeSource.value"> · {{ sync.activeSource.value.name }}</template>
        </span>
        <span v-if="sync.freshness.value?.stale" class="sync-pill sync-pill--warn">資料已過期</span>
      </div>
      <div class="sync-workbar-right">
        <span class="sync-workbar-badge">來源為唯一資料源（只讀拉取）</span>
        <button class="sync-btn" type="button" :disabled="sync.testing.value" @click="sync.testConnection()">
          <UIcon name="i-lucide-activity" />
          <span>{{ sync.testing.value ? '測試中…' : '測試連接' }}</span>
        </button>
        <button
          v-if="sync.canTrigger.value"
          class="sync-btn sync-btn--primary"
          type="button"
          :disabled="sync.triggering.value"
          @click="sync.triggerSync()"
        >
          <UIcon name="i-lucide-refresh-cw" />
          <span>{{ sync.triggering.value ? '同步中…' : '立即同步' }}</span>
        </button>
      </div>
    </header>

    <div v-if="sync.errorMessage.value || sync.message.value" class="sync-main" style="margin-bottom: 14px">
      <div v-if="sync.errorMessage.value" class="sync-alert sync-alert--error">
        {{ sync.errorMessage.value }}
        <ul v-if="sync.fieldIssues.value.length">
          <li v-for="(issue, i) in sync.fieldIssues.value" :key="i">
            <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
          </li>
        </ul>
      </div>
      <div v-else-if="sync.message.value" class="sync-alert sync-alert--ok">{{ sync.message.value }}</div>
    </div>

    <NuxtPage />
  </div>
</template>
