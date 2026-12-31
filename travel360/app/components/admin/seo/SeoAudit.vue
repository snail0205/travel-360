<script setup lang="ts">
/**
 * 問題審計：依嚴重程度篩選、批量標記已處理，右側抽屜顯示原因、受影響 URL 與修復建議。
 * 問題清單由後端即時掃描，標記已處理會寫入 SEO 模組草稿的 audit.dismissed。
 */
import type { SeoConfig } from '~~/shared/cms/seo'
import { formatHkTime } from '~/composables/useGlobalSettings'
import type { SeoAuditIssue, SeoOverview } from '~/composables/useSeoConfig'

const props = defineProps<{
  config: SeoConfig
  issues: SeoAuditIssue[]
  overview: SeoOverview | null
  loading: boolean
  focusIssueId: string | null
}>()

const emit = defineEmits<{
  toast: [message: string]
  scan: []
  'focus-clear': []
}>()

type AuditFilter = 'all' | 'critical' | 'warning' | 'geo'

const filter = ref<AuditFilter>('all')
const selected = ref<string[]>([])
const drawerOpen = ref(false)
const activeIssue = ref<SeoAuditIssue | null>(null)

const SEVERITY_META: Record<SeoAuditIssue['severity'], { label: string; dot: string }> = {
  critical: { label: '嚴重', dot: 'is-danger' },
  warning: { label: '警告', dot: 'is-warn' },
  geo: { label: 'GEO', dot: 'is-muted' }
}

const FILTERS: { key: AuditFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'critical', label: '嚴重' },
  { key: 'warning', label: '警告' },
  { key: 'geo', label: 'GEO 建議' }
]

const counts = computed(() => {
  const base = { all: 0, critical: 0, warning: 0, geo: 0 }
  for (const issue of props.issues) {
    base.all += issue.count
    base[issue.severity] += issue.count
  }
  return base
})

const filteredIssues = computed(() =>
  filter.value === 'all' ? props.issues : props.issues.filter(issue => issue.severity === filter.value)
)

const allSelected = computed(
  () => filteredIssues.value.length > 0 && filteredIssues.value.every(issue => selected.value.includes(issue.id))
)

const dismissedCount = computed(() => props.config.audit.dismissed.length)

function toggleSelectAll(checked: boolean) {
  const ids = filteredIssues.value.map(issue => issue.id)
  if (checked) {
    selected.value = [...new Set([...selected.value, ...ids])]
  } else {
    selected.value = selected.value.filter(id => !ids.includes(id))
  }
}

function toggleRow(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter(item => item !== id)
    : [...selected.value, id]
}

function markDismissed(ids: string[]) {
  if (!ids.length) return
  props.config.audit.dismissed = [...new Set([...props.config.audit.dismissed, ...ids])]
}

function bulkResolve() {
  const ids = [...selected.value]
  if (!ids.length) return
  markDismissed(ids)
  selected.value = []
  emit('toast', `已標記 ${ids.length} 項問題為已處理，儲存草稿後生效`)
}

function restoreDismissed() {
  props.config.audit.dismissed = []
  emit('toast', '已恢復全部已標記的問題')
}

function openIssue(issue: SeoAuditIssue) {
  activeIssue.value = issue
  drawerOpen.value = true
}

function closeDrawer() {
  drawerOpen.value = false
  activeIssue.value = null
  emit('focus-clear')
}

function resolveActive() {
  if (!activeIssue.value) return
  markDismissed([activeIssue.value.id])
  emit('toast', '已標記為已處理，儲存草稿後生效')
  closeDrawer()
}

watch(
  () => props.focusIssueId,
  (id) => {
    if (!id) return
    const found = props.issues.find(issue => issue.id === id)
    if (found) openIssue(found)
  },
  { immediate: true }
)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && drawerOpen.value) closeDrawer()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <section class="seo-page">
    <div class="seo-title-row">
      <div class="seo-title-group">
        <h1 class="seo-h1">問題審計</h1>
        <span class="seo-status-pill" :class="counts.all === 0 ? 'is-ok' : 'is-warn'">
          <i class="seo-dot" :class="counts.all === 0 ? 'is-ok' : 'is-warn'"></i>
          {{ counts.all === 0 ? '全站體檢通過' : `${counts.all} 項待修復` }}
        </span>
        <span v-if="overview" class="seo-muted seo-body-sm">上次掃描：{{ formatHkTime(overview.generatedAt) }}</span>
      </div>
      <button type="button" class="seo-btn seo-btn--sm" :disabled="loading" @click="emit('scan')">
        <UIcon name="i-lucide-refresh-cw" class="seo-btn-icon" :class="{ 'is-spin': loading }" />
        {{ loading ? '掃描中…' : '重新掃描' }}
      </button>
    </div>

    <div class="seo-filterbar">
      <div class="seo-filter-group">
        <button
          v-for="item in FILTERS"
          :key="item.key"
          type="button"
          class="seo-filter-btn"
          :class="{ 'is-active': filter === item.key }"
          @click="filter = item.key"
        >
          {{ item.label }} ({{ counts[item.key] }})
        </button>
      </div>
      <button
        v-if="selected.length"
        type="button"
        class="seo-btn seo-btn--sm seo-btn--tint"
        @click="bulkResolve"
      >
        批量標記已處理 ({{ selected.length }})
      </button>
    </div>

    <div v-if="dismissedCount" class="seo-dismissed-note">
      <span>已標記處理 {{ dismissedCount }} 項問題（儲存草稿後生效）</span>
      <button type="button" class="seo-link-btn" @click="restoreDismissed">恢復全部</button>
    </div>

    <div class="seo-table-wrap">
      <table class="seo-table">
        <thead>
          <tr>
            <th class="seo-col-check">
              <input
                class="seo-checkbox"
                type="checkbox"
                :checked="allSelected"
                aria-label="全選問題"
                @change="toggleSelectAll(($event.target as HTMLInputElement).checked)"
              />
            </th>
            <th>級別</th>
            <th>問題描述</th>
            <th>類型</th>
            <th>數量</th>
            <th class="is-right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="issue in filteredIssues" :key="issue.id" class="is-hoverable is-clickable" @click="openIssue(issue)">
            <td @click.stop>
              <input
                class="seo-checkbox"
                type="checkbox"
                :checked="selected.includes(issue.id)"
                :aria-label="`選取 ${issue.title}`"
                @change="toggleRow(issue.id)"
              />
            </td>
            <td class="seo-cell-nowrap">
              <span class="seo-status" :class="issue.severity === 'critical' ? 'is-danger' : issue.severity === 'warning' ? 'is-warn' : 'is-muted'">
                <i class="seo-dot" :class="SEVERITY_META[issue.severity].dot"></i>
                {{ SEVERITY_META[issue.severity].label }}
              </span>
            </td>
            <td class="seo-cell-title">{{ issue.title }}</td>
            <td class="seo-muted">{{ issue.type }}</td>
            <td class="seo-mono">{{ issue.count }}</td>
            <td class="is-right" @click.stop>
              <button type="button" class="seo-link-btn" @click="openIssue(issue)">詳情</button>
            </td>
          </tr>
          <tr v-if="!filteredIssues.length">
            <td colspan="6" class="seo-table-empty">
              {{ loading ? '正在掃描全站內容…' : counts.all === 0 ? '目前沒有待修復問題' : '此級別沒有問題' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Issue Detail Drawer -->
    <Teleport to="body">
      <div v-if="drawerOpen && activeIssue" class="seo-drawer-backdrop" @click="closeDrawer"></div>
      <aside
        v-if="drawerOpen && activeIssue"
        class="seo-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="審計問題詳情"
      >
        <div class="seo-drawer-head">
          <h2 class="seo-h2">審計問題詳情</h2>
          <button type="button" class="seo-icon-btn" aria-label="關閉抽屜" @click="closeDrawer">
            <UIcon name="i-lucide-x" />
          </button>
        </div>
        <div class="seo-drawer-body">
          <div class="seo-drawer-meta">
            <span class="seo-status" :class="activeIssue.severity === 'critical' ? 'is-danger' : activeIssue.severity === 'warning' ? 'is-warn' : 'is-muted'">
              <i class="seo-dot" :class="SEVERITY_META[activeIssue.severity].dot"></i>
              {{ SEVERITY_META[activeIssue.severity].label }}
            </span>
            <span class="seo-muted">· {{ activeIssue.type }} · {{ activeIssue.count }} 項</span>
          </div>
          <h3 class="seo-drawer-title">{{ activeIssue.title }}</h3>

          <div class="seo-box">
            <div class="seo-box-label">原因分析</div>
            <p class="seo-body-text">{{ activeIssue.reason }}</p>
          </div>

          <div class="seo-drawer-block">
            <div class="seo-box-label">受影響 URL（示例）</div>
            <div v-for="url in activeIssue.urls" :key="url" class="seo-url-item">{{ url }}</div>
            <div v-if="activeIssue.count > activeIssue.urls.length" class="seo-hint">
              另有 {{ activeIssue.count - activeIssue.urls.length }} 項未逐一列出。
            </div>
          </div>

          <div class="seo-fix-box">
            <div class="seo-box-label">修復建議</div>
            <p class="seo-body-text">{{ activeIssue.fix }}</p>
          </div>
        </div>
        <div class="seo-drawer-foot">
          <button type="button" class="seo-btn seo-btn--sm" @click="closeDrawer">關閉</button>
          <button type="button" class="seo-btn seo-btn--sm seo-btn--primary" @click="resolveActive">標記已解決</button>
        </div>
      </aside>
    </Teleport>
  </section>
</template>
