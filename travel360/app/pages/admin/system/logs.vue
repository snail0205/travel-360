<script setup lang="ts">
/**
 * 操作日誌（/admin/system/logs）：查看後台所有寫操作的審計記錄。
 * - 篩選：操作人 / 動作 / 開始日期 / 結束日期（香港時間），條件同步到地址列，刷新不丟
 * - 分頁：每頁 20 條，顯示總數
 * - 需要 logs.view 權限（super_admin / ops_admin / viewer）
 */
import { formatHkTime } from '~/composables/useGlobalSettings'

definePageMeta({ layout: 'admin' })
useHead({ title: '操作日誌 | 旅遊360 CMS' })

interface LogItem {
  id: number
  createdAt: string
  userId: string | null
  username: string | null
  displayName: string | null
  ip: string | null
  action: string
  domain: string | null
  entityId: string | null
  before: unknown
  after: unknown
}

interface Operator {
  id: string
  username: string
  displayName: string | null
}

/** 常見動作的中文名稱（未收錄的動作直接顯示原始 action 碼） */
const ACTION_LABELS: Record<string, string> = {
  'auth.login': '登入',
  'auth.logout': '登出',
  'auth.login_failed': '登入失敗',
  'auth.change_password': '修改本人密碼',
  'auth.mfa_challenge': '二次驗證待校驗',
  'auth.mfa_login': '二次驗證登入',
  'auth.mfa_failed': '二次驗證失敗',
  'auth.mfa_setup': '產生二次驗證密鑰',
  'auth.mfa_enable': '啟用二次驗證',
  'auth.mfa_disable': '關閉二次驗證',
  'auth.mfa_recovery_codes': '重設恢復碼',
  'content.create': '新建內容',
  'content.save_draft': '儲存內容草稿',
  'content.publish': '發佈內容',
  'content.retract': '撤回內容',
  'content.rollback': '還原內容版本',
  'content.schedule': '設定定時發佈',
  'content.schedule_cancel': '取消定時發佈',
  'content.delete': '刪除內容',
  'module.create': '新建模組',
  'module.save_draft': '儲存模組草稿',
  'module.publish': '發佈模組',
  'module.retract': '撤回模組',
  'module.rollback': '還原模組版本',
  'module.schedule': '設定模組定時發佈',
  'module.schedule_cancel': '取消模組定時發佈',
  'media.upload': '上傳素材',
  'media.update': '修改素材',
  'media.delete': '刪除素材',
  'sync.trigger': '觸發同步',
  'sync.settings': '修改同步設定',
  'sync.source': '修改同步來源',
  'sync.csv_commit': 'CSV 匯入',
  'redirect.create': '新增重定向',
  'redirect.update': '修改重定向',
  'redirect.delete': '刪除重定向',
  'user.create': '建立帳號',
  'user.update': '修改帳號',
  'user.reset_password': '重設密碼',
  'taxonomy.create': '新增標籤',
  'taxonomy.update': '修改標籤',
  'taxonomy.delete': '刪除標籤',
  'mapping.create': '新增映射',
  'mapping.update': '修改映射',
  'mapping.delete': '刪除映射',
  'tour.marketing': '修改行銷配置'
}

const route = useRoute()
const router = useRouter()
const qStr = (v: unknown) => (typeof v === 'string' ? v : '')

function initialPage(): number {
  const n = Number(qStr(route.query.page))
  return Number.isInteger(n) && n > 0 ? n : 1
}

const pageSize = 20
const userIdFilter = ref(qStr(route.query.userId))
const actionFilter = ref(qStr(route.query.action))
const fromFilter = ref(qStr(route.query.from))
const toFilter = ref(qStr(route.query.to))
const page = ref(initialPage())

const items = ref<LogItem[]>([])
const total = ref(0)
const operators = ref<Operator[]>([])
const actions = ref<string[]>([])
const loading = ref(false)
const errorMessage = ref('')

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    const res = await $fetch<{
      data: { items: LogItem[]; total: number; actions: string[]; operators: Operator[] }
    }>('/api/admin/logs', {
      query: {
        userId: userIdFilter.value || undefined,
        action: actionFilter.value || undefined,
        from: fromFilter.value || undefined,
        to: toFilter.value || undefined,
        page: page.value,
        pageSize
      }
    })
    items.value = res.data.items
    total.value = res.data.total
    actions.value = res.data.actions
    operators.value = res.data.operators
    if (page.value > totalPages.value) {
      page.value = totalPages.value
      await load()
    }
  } catch (err) {
    errorMessage.value = apiError(err, '載入操作日誌失敗')
  } finally {
    loading.value = false
  }
}

/** 把目前篩選條件寫回地址列（需求文檔 §6.1：刷新或返回列表不丟條件） */
function syncQuery() {
  const query: Record<string, string> = {}
  if (userIdFilter.value) query.userId = userIdFilter.value
  if (actionFilter.value) query.action = actionFilter.value
  if (fromFilter.value) query.from = fromFilter.value
  if (toFilter.value) query.to = toFilter.value
  if (page.value > 1) query.page = String(page.value)
  void router.replace({ query })
}

function search() {
  page.value = 1
  syncQuery()
  void load()
}

function reset() {
  userIdFilter.value = ''
  actionFilter.value = ''
  fromFilter.value = ''
  toFilter.value = ''
  page.value = 1
  syncQuery()
  void load()
}

function prevPage() {
  if (page.value <= 1) return
  page.value--
  syncQuery()
  void load()
}

function nextPage() {
  if (page.value >= totalPages.value) return
  page.value++
  syncQuery()
  void load()
}

function operatorName(item: LogItem): string {
  if (item.displayName || item.username) return item.displayName || item.username || ''
  return item.userId ? '（未知帳號）' : '系統'
}

function actionLabel(action: string): string {
  return ACTION_LABELS[action] || action
}

function pretty(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

onMounted(load)
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">操作日誌</h1>
    </div>

    <div v-if="errorMessage" class="cms-errors">{{ errorMessage }}</div>

    <div class="cms-card">
      <div class="filters">
        <select v-model="userIdFilter" class="cms-select filter-s" @change="search">
          <option value="">全部操作人</option>
          <option v-for="op in operators" :key="op.id" :value="op.id">
            {{ op.displayName || op.username }}（{{ op.username }}）
          </option>
        </select>
        <select v-model="actionFilter" class="cms-select filter-s" @change="search">
          <option value="">全部動作</option>
          <option v-for="act in actions" :key="act" :value="act">{{ actionLabel(act) }}（{{ act }}）</option>
        </select>
        <label class="date-field">
          <span>開始</span>
          <input v-model="fromFilter" class="cms-input" type="date" />
        </label>
        <label class="date-field">
          <span>結束</span>
          <input v-model="toFilter" class="cms-input" type="date" />
        </label>
        <button class="cms-btn" @click="search">搜尋</button>
        <button class="cms-btn" @click="reset">重置</button>
      </div>

      <div v-if="loading" class="cms-empty">載入中…</div>
      <div v-else-if="!items.length" class="cms-empty">沒有符合條件的操作記錄</div>
      <table v-else class="cms-table cms-table--rows">
        <thead>
          <tr>
            <th>時間（香港）</th>
            <th>操作人</th>
            <th>動作</th>
            <th>對象</th>
            <th>IP</th>
            <th>摘要</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>{{ formatHkTime(item.createdAt) }}</td>
            <td>{{ operatorName(item) }}</td>
            <td>
              <span class="cms-cell-title">{{ actionLabel(item.action) }}</span>
              <span class="cms-cell-path">{{ item.action }}</span>
            </td>
            <td>
              <span class="cms-cell-path">
                {{ item.domain || '—' }}{{ item.entityId ? ` · ${item.entityId}` : '' }}
              </span>
            </td>
            <td>{{ item.ip || '—' }}</td>
            <td>
              <details v-if="item.before || item.after" class="log-details">
                <summary>查看</summary>
                <div v-if="item.before" class="log-block">
                  <span class="log-block__k">修改前</span>
                  <pre>{{ pretty(item.before) }}</pre>
                </div>
                <div v-if="item.after" class="log-block">
                  <span class="log-block__k">修改後</span>
                  <pre>{{ pretty(item.after) }}</pre>
                </div>
              </details>
              <span v-else class="cms-cell-path">—</span>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="cms-pager">
        <span class="cms-pager-info">共 {{ total }} 條 · 第 {{ page }} / {{ totalPages }} 頁</span>
        <button class="cms-pager-btn" :disabled="page <= 1" @click="prevPage">上一頁</button>
        <button class="cms-pager-btn" :disabled="page >= totalPages" @click="nextPage">下一頁</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: flex-end;
  margin-bottom: 16px;
}

.filter-s {
  width: 200px;
}

.date-field {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #4b5563;
}

.date-field .cms-input {
  width: 150px;
}

.log-details summary {
  cursor: pointer;
  font-size: 12px;
  color: var(--cms-brand);
}

.log-block {
  margin-top: 6px;
}

.log-block__k {
  display: block;
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 2px;
}

.log-block pre {
  margin: 0;
  padding: 8px;
  max-width: 360px;
  overflow-x: auto;
  font-size: 12px;
  line-height: 1.5;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 4px;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
