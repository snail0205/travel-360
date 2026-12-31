<script setup lang="ts">
/**
 * 數據映射（/admin/system/sync/mapping）。
 * 對齊設計稿 PAGE 04：來源產品類型 → CMS 網站分類的映射規則與狀態，
 * 並列出尚未映射的來源產品類型，引導前往分類字典維護頁處理。
 */
import type { SyncMappingSummaryDto } from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

const sync = inject<SyncCenter>('sync-state')!

const data = ref<SyncMappingSummaryDto | null>(null)
const loading = ref(true)
const loadError = ref('')

function apiError(err: unknown): string {
  const d = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return d?.error?.message || d?.message || '載入映射摘要失敗'
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: SyncMappingSummaryDto }>('/api/admin/sync/mapping')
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
</script>

<template>
  <div class="sync-page">
    <div class="sync-page-head">
      <div>
        <h1 class="sync-page-title">數據映射</h1>
        <p class="sync-page-desc">
          定義「後台收客及管理系統」來源產品類型與「T360 CMS」網站分類的對應規則；未映射的產品不會進入前台分類列表與篩選。
        </p>
      </div>
      <NuxtLink class="sync-btn" to="/admin/decor/global#mappings">前往分類字典維護 →</NuxtLink>
    </div>

    <div v-if="loadError" class="sync-alert sync-alert--error">{{ loadError }}</div>
    <div v-if="loading && !data" class="sync-empty">載入中…</div>

    <template v-else-if="data">
      <div class="sync-mini-grid" style="border: 1px solid var(--sync-border); border-radius: 14px; background: var(--sync-surface)">
        <div class="sync-mini-cell" style="padding-left: 20px">
          <span class="sync-mini-label">已配置映射</span>
          <span class="sync-mini-value">{{ data.totals.mapped }}</span>
          <span class="sync-mini-value is-mono">啟用 {{ data.totals.enabled }} 條</span>
        </div>
        <div class="sync-mini-cell">
          <span class="sync-mini-label">未映射來源類型</span>
          <span class="sync-mini-value" :class="data.totals.unmapped ? 'is-error' : 'is-ok'">
            {{ data.totals.unmapped }}
          </span>
          <span class="sync-mini-value is-mono">{{ data.totals.unmapped ? '需人工建立映射' : '全部已映射' }}</span>
        </div>
        <div class="sync-mini-cell" style="padding-right: 20px">
          <span class="sync-mini-label">已映射覆蓋產品數</span>
          <span class="sync-mini-value">{{ data.totals.tourCount.toLocaleString() }}</span>
          <span class="sync-mini-value is-mono">依映射關聯的旅遊產品</span>
        </div>
      </div>

      <section class="sync-card">
        <div class="sync-card-head">
          <h2>產品類型映射規則</h2>
          <span class="sync-section-note">來源欄位只讀 · 目標分類可維護</span>
        </div>
        <div v-if="!data.items.length" class="sync-empty">尚未建立任何產品類型映射。</div>
        <div v-else class="sync-table-wrap">
          <table class="sync-table">
            <thead>
              <tr>
                <th>來源產品類型（只讀）</th>
                <th>目標網站分類</th>
                <th>關聯產品數</th>
                <th>備註</th>
                <th class="sync-right">狀態</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in data.items" :key="row.id">
                <td class="sync-mono">{{ row.sourceValue }}</td>
                <td>
                  {{ row.websiteCategoryName || row.websiteCategoryKey }}
                  <span class="sync-muted">（{{ row.websiteCategoryKey }}）</span>
                </td>
                <td class="sync-mono">{{ row.tourCount.toLocaleString() }}</td>
                <td class="sync-muted">{{ row.note || '—' }}</td>
                <td class="sync-right">
                  <span class="sync-status" :class="row.enabled ? 'is-ok' : 'is-idle'">
                    {{ row.enabled ? '已映射' : '已停用' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="sync-card">
        <div class="sync-card-head">
          <h2>待處理：未映射的來源產品類型</h2>
          <NuxtLink class="sync-link" to="/admin/decor/global#mappings">前往建立映射 →</NuxtLink>
        </div>
        <div v-if="!data.unmapped.length" class="sync-empty">
          太好了，目前所有來源產品類型皆已完成映射。
        </div>
        <div v-else class="sync-table-wrap">
          <table class="sync-table">
            <thead>
              <tr>
                <th>來源產品類型</th>
                <th>關聯產品數</th>
                <th class="sync-right">狀態</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in data.unmapped" :key="row.productType">
                <td class="sync-mono">{{ row.productType }}</td>
                <td class="sync-mono">{{ row.count.toLocaleString() }}</td>
                <td class="sync-right">
                  <span class="sync-status is-warning">待映射</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>
