<script setup lang="ts">
/**
 * 帳號與角色（/admin/system/users）。
 *
 * 維護後台帳號：新增、改角色 / 狀態 / 顯示名稱、重設密碼。
 * 僅超級管理員可用（user.manage）；服務端 requirePermission 再次校驗。
 * 防呆（服務端強制）：不能停用自己、不能改自己的角色、至少保留一位啟用中的超級管理員。
 */
import { ROLE_LABELS, ROLES, type Role } from '../../../../shared/cms/permissions'
import { formatHkTime } from '~/composables/useGlobalSettings'

definePageMeta({ layout: 'admin' })
useHead({ title: '帳號與角色 | 旅遊360 CMS' })

interface UserItem {
  id: string
  username: string
  displayName: string | null
  role: Role
  status: string
  failedAttempts: number
  lockedUntil: string | null
  lastLoginAt: string | null
  createdAt: string
  updatedAt: string
}

interface FieldIssue {
  level: string
  field: string
  message: string
}

const items = ref<UserItem[]>([])
const meId = ref('')
const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const message = ref('')
const showForm = ref(false)
const editingId = ref<string | null>(null)

const form = reactive({
  username: '',
  displayName: '',
  role: 'editor' as Role,
  status: 'active',
  password: ''
})

const isEditing = computed(() => editingId.value !== null)
const isEditingSelf = computed(() => isEditing.value && editingId.value === meId.value)

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}
function extractIssues(err: unknown): FieldIssue[] {
  const data = (err as { data?: { error?: { fields?: FieldIssue[] } } })?.data
  return Array.isArray(data?.error?.fields) ? data!.error!.fields! : []
}
function clearNotices() {
  errorMessage.value = ''
  fieldIssues.value = []
  message.value = ''
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: { items: UserItem[] } }>('/api/admin/users')
    items.value = res.data.items
  } catch (err) {
    errorMessage.value = apiError(err, '載入帳號列表失敗')
  } finally {
    loading.value = false
  }
}

async function loadMe() {
  try {
    const res = await $fetch<{ user: { id: string } }>('/api/admin/auth/me')
    meId.value = res.user.id
  } catch {
    // 登入態由外殼 layout 統一處理，此處忽略
  }
}

function openCreate() {
  clearNotices()
  editingId.value = null
  form.username = ''
  form.displayName = ''
  form.role = 'editor'
  form.status = 'active'
  form.password = ''
  showForm.value = true
}

function openEdit(item: UserItem) {
  clearNotices()
  editingId.value = item.id
  form.username = item.username
  form.displayName = item.displayName || ''
  form.role = item.role
  form.status = item.status
  form.password = ''
  showForm.value = true
}

function closeForm() {
  showForm.value = false
  editingId.value = null
  form.password = ''
}

async function submit() {
  busy.value = true
  clearNotices()
  try {
    if (editingId.value) {
      const body: Record<string, unknown> = {
        displayName: form.displayName.trim(),
        role: form.role,
        status: form.status
      }
      if (form.password.trim()) body.password = form.password
      await $fetch(`/api/admin/users/${editingId.value}`, { method: 'PATCH', body })
      message.value = form.password.trim() ? '帳號已更新，密碼已重設' : '帳號已更新'
    } else {
      await $fetch('/api/admin/users', {
        method: 'POST',
        body: {
          username: form.username.trim(),
          displayName: form.displayName.trim() || undefined,
          role: form.role,
          password: form.password
        }
      })
      message.value = '帳號已建立'
    }
    closeForm()
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '儲存失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

function isLocked(item: UserItem): boolean {
  return !!item.lockedUntil && new Date(item.lockedUntil).getTime() > Date.now()
}

onMounted(() => {
  void loadMe()
  void load()
})
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">帳號與角色</h1>
      <div class="actions">
        <button class="cms-btn cms-btn--primary" @click="openCreate">＋ 新增帳號</button>
      </div>
    </div>

    <div v-if="errorMessage" class="cms-errors">{{ errorMessage }}</div>
    <div v-if="fieldIssues.length" class="cms-alert cms-alert--warn">
      <strong>校驗提示</strong>
      <ul>
        <li v-for="(issue, i) in fieldIssues" :key="i">
          <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
        </li>
      </ul>
    </div>
    <div v-if="message" class="cms-alert cms-alert--ok">{{ message }}</div>

    <div v-if="showForm" class="cms-card">
      <h2 class="cms-card-title">{{ isEditing ? `編輯帳號「${form.username}」` : '新增帳號' }}</h2>
      <div class="cms-row">
        <div class="cms-col cms-field">
          <label class="cms-label">帳號</label>
          <input
            v-model="form.username"
            class="cms-input"
            type="text"
            maxlength="32"
            :disabled="isEditing"
            placeholder="如 editor01"
          />
          <div class="cms-hint">3–32 位英文字母、數字或 . _ -，建立後不可修改。</div>
        </div>
        <div class="cms-col cms-field">
          <label class="cms-label">顯示名稱</label>
          <input v-model="form.displayName" class="cms-input" type="text" maxlength="128" placeholder="如 小陳" />
        </div>
      </div>
      <div class="cms-row">
        <div class="cms-col cms-field small">
          <label class="cms-label">角色</label>
          <select v-model="form.role" class="cms-select" :disabled="isEditingSelf">
            <option v-for="role in ROLES" :key="role" :value="role">{{ ROLE_LABELS[role] }}</option>
          </select>
          <div class="cms-hint">不能修改自己的角色。</div>
        </div>
        <div v-if="isEditing" class="cms-col cms-field small">
          <label class="cms-label">狀態</label>
          <select v-model="form.status" class="cms-select" :disabled="isEditingSelf">
            <option value="active">啟用</option>
            <option value="disabled">停用</option>
          </select>
          <div class="cms-hint">停用後該帳號的登入會話立即失效。</div>
        </div>
        <div class="cms-col cms-field wide">
          <label class="cms-label">{{ isEditing ? '重設密碼（可選）' : '初始密碼' }}</label>
          <input
            v-model="form.password"
            class="cms-input"
            type="password"
            maxlength="200"
            autocomplete="new-password"
            :placeholder="isEditing ? '留空則不修改，至少 8 位' : '至少 8 位'"
          />
          <div class="cms-hint">密碼只存安全哈希，後台不再顯示；重設密碼會踢出該帳號其他會話。</div>
        </div>
      </div>
      <div class="form-btns">
        <button class="cms-btn cms-btn--primary" :disabled="busy" @click="submit">
          {{ busy ? '儲存中…' : '儲存' }}
        </button>
        <button class="cms-btn" :disabled="busy" @click="closeForm">取消</button>
      </div>
    </div>

    <div class="cms-card">
      <div v-if="loading" class="cms-empty">載入中…</div>
      <div v-else-if="!items.length" class="cms-empty">尚未建立任何帳號</div>
      <table v-else class="cms-table cms-table--rows">
        <thead>
          <tr>
            <th>帳號</th>
            <th>顯示名稱</th>
            <th>角色</th>
            <th>狀態</th>
            <th>最後登入</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td>
              <span class="cms-cell-title">{{ item.username }}</span>
              <span v-if="item.id === meId" class="cms-cell-path">目前登入帳號</span>
            </td>
            <td>{{ item.displayName || '—' }}</td>
            <td>
              <span class="cms-badge cms-badge--muted">{{ ROLE_LABELS[item.role] }}</span>
            </td>
            <td>
              <span class="cms-badge" :class="item.status === 'active' ? 'cms-badge--published' : 'cms-badge--draft'">
                {{ item.status === 'active' ? '啟用中' : '已停用' }}
              </span>
              <span v-if="isLocked(item)" class="cms-cell-path">鎖定至 {{ formatHkTime(item.lockedUntil) }}</span>
            </td>
            <td>{{ formatHkTime(item.lastLoginAt) }}</td>
            <td>
              <div class="row-ops">
                <button class="cms-btn cms-btn--sm" @click="openEdit(item)">編輯</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cms-col.small {
  flex: 0 0 170px;
  min-width: 150px;
}
</style>
