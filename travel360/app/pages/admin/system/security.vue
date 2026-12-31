<script setup lang="ts">
/**
 * 帳號安全（/admin/system/security）——需求文檔 §4.2「P1 增加管理員二次驗證」。
 *
 * 管理當前登入帳號的 TOTP 二次驗證：啟用（掃碼 / 手動輸入密鑰 + 一次性恢復碼）、關閉、重設恢復碼。
 * 所有操作都在本人帳號上進行；服務端 requireAdmin 再次校驗。
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '帳號安全 | 旅遊360 CMS' })

type View = 'idle' | 'setup' | 'recovery'

const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const message = ref('')

const enabled = ref(false)
const recoveryCodesLeft = ref(0)

const view = ref<View>('idle')
const setupData = ref<{ secret: string; otpauthUri: string; qrDataUrl: string } | null>(null)
const setupCode = ref('')
const recoveryCodes = ref<string[]>([])
const copied = ref('')

// 關閉 / 重設恢復碼前的驗證碼輸入
const promptAction = ref<'disable' | 'regenerate' | null>(null)
const promptCode = ref('')

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

function clearNotices() {
  errorMessage.value = ''
  message.value = ''
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: { enabled: boolean; recoveryCodesLeft: number } }>(
      '/api/admin/auth/mfa/status'
    )
    enabled.value = res.data.enabled
    recoveryCodesLeft.value = res.data.recoveryCodesLeft
  } catch (err) {
    errorMessage.value = apiError(err, '載入二次驗證狀態失敗')
  } finally {
    loading.value = false
  }
}

async function copy(text: string, tag: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = tag
    setTimeout(() => {
      if (copied.value === tag) copied.value = ''
    }, 1500)
  } catch {
    errorMessage.value = '複製失敗，請手動選取'
  }
}

// ---------------------------------------------------------------------------
// 啟用流程
// ---------------------------------------------------------------------------

async function startSetup() {
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{
      data: { secret: string; otpauthUri: string; qrDataUrl: string }
    }>('/api/admin/auth/mfa/setup', { method: 'POST' })
    setupData.value = res.data
    setupCode.value = ''
    recoveryCodes.value = []
    view.value = 'setup'
  } catch (err) {
    errorMessage.value = apiError(err, '產生密鑰失敗')
  } finally {
    busy.value = false
  }
}

async function confirmEnable() {
  if (!setupCode.value.trim()) {
    errorMessage.value = '請輸入驗證器顯示的 6 位動態口令'
    return
  }
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { recoveryCodes: string[] } }>(
      '/api/admin/auth/mfa/enable',
      { method: 'POST', body: { code: setupCode.value.trim() } }
    )
    recoveryCodes.value = res.data.recoveryCodes
    enabled.value = true
    recoveryCodesLeft.value = res.data.recoveryCodes.length
    setupData.value = null
    setupCode.value = ''
    view.value = 'recovery'
    message.value = '二次驗證已啟用'
  } catch (err) {
    errorMessage.value = apiError(err, '啟用失敗')
  } finally {
    busy.value = false
  }
}

function cancelSetup() {
  view.value = 'idle'
  setupData.value = null
  setupCode.value = ''
  clearNotices()
}

function finishRecovery() {
  view.value = 'idle'
  recoveryCodes.value = []
  clearNotices()
}

// ---------------------------------------------------------------------------
// 關閉 / 重設恢復碼
// ---------------------------------------------------------------------------

function openPrompt(action: 'disable' | 'regenerate') {
  clearNotices()
  promptAction.value = action
  promptCode.value = ''
}

function closePrompt() {
  if (busy.value) return
  promptAction.value = null
  promptCode.value = ''
}

async function submitPrompt() {
  if (!promptAction.value) return
  if (!promptCode.value.trim()) {
    errorMessage.value = '請輸入動態口令或恢復碼'
    return
  }
  busy.value = true
  clearNotices()
  const action = promptAction.value
  try {
    if (action === 'disable') {
      await $fetch('/api/admin/auth/mfa/disable', {
        method: 'POST',
        body: { code: promptCode.value.trim() }
      })
      enabled.value = false
      recoveryCodesLeft.value = 0
      message.value = '二次驗證已關閉'
    } else {
      const res = await $fetch<{ data: { recoveryCodes: string[] } }>(
        '/api/admin/auth/mfa/recovery-codes',
        { method: 'POST', body: { code: promptCode.value.trim() } }
      )
      recoveryCodes.value = res.data.recoveryCodes
      recoveryCodesLeft.value = res.data.recoveryCodes.length
      view.value = 'recovery'
      message.value = '恢復碼已重設'
    }
    promptAction.value = null
    promptCode.value = ''
  } catch (err) {
    errorMessage.value = apiError(err, action === 'disable' ? '關閉失敗' : '重設失敗')
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">帳號安全</h1>
    </div>

    <div v-if="errorMessage" class="cms-errors">{{ errorMessage }}</div>
    <div v-if="message" class="cms-alert cms-alert--ok">{{ message }}</div>

    <div v-if="loading" class="cms-card">
      <div class="cms-empty">載入中…</div>
    </div>

    <!-- 狀態總覽 -->
    <div v-else-if="view === 'idle'" class="cms-card">
      <div class="mfa-head">
        <h2 class="cms-card-title">二次驗證（TOTP）</h2>
        <span
          class="cms-badge"
          :class="enabled ? 'cms-badge--published' : 'cms-badge--draft'"
        >
          {{ enabled ? '已啟用' : '未啟用' }}
        </span>
      </div>

      <p class="mfa-desc">
        <template v-if="enabled">
          登入時需輸入驗證器 App 的動態口令。剩餘可用恢復碼：<strong>{{ recoveryCodesLeft }}</strong>
          組，建議在遺失驗證器時使用。
        </template>
        <template v-else>
          尚未啟用。建議啟用二次驗證，降低密碼被盜用的風險。啟用需要一個支援 TOTP 的驗證器 App
          （如 Google Authenticator、Microsoft Authenticator、1Password 等）。
        </template>
      </p>

      <div class="mfa-actions">
        <button v-if="!enabled" class="cms-btn cms-btn--primary" :disabled="busy" @click="startSetup">
          啟用二次驗證
        </button>
        <template v-else>
          <button class="cms-btn" :disabled="busy" @click="openPrompt('regenerate')">重設恢復碼</button>
          <button class="cms-btn cms-btn--danger" :disabled="busy" @click="openPrompt('disable')">
            關閉二次驗證
          </button>
        </template>
      </div>
    </div>

    <!-- 啟用嚮導 -->
    <div v-else-if="view === 'setup' && setupData" class="cms-card">
      <h2 class="cms-card-title">啟用二次驗證</h2>
      <ol class="mfa-steps">
        <li>
          <div class="mfa-step-title">用驗證器 App 掃描二維碼</div>
          <img class="mfa-qr" :src="setupData.qrDataUrl" alt="二次驗證二維碼" width="220" height="220" />
        </li>
        <li>
          <div class="mfa-step-title">或手動輸入密鑰</div>
          <div class="mfa-secret">
            <code class="mfa-secret__code">{{ setupData.secret }}</code>
            <button class="cms-btn cms-btn--sm" @click="copy(setupData.secret, 'secret')">
              {{ copied === 'secret' ? '已複製' : '複製' }}
            </button>
          </div>
          <div class="cms-hint">密鑰僅用於綁定驗證器，請勿洩露給他人。</div>
        </li>
        <li>
          <div class="mfa-step-title">輸入 App 顯示的 6 位動態口令完成啟用</div>
          <input
            v-model="setupCode"
            class="cms-input mfa-code"
            type="text"
            inputmode="numeric"
            maxlength="6"
            placeholder="6 位數字"
          />
        </li>
      </ol>
      <div class="mfa-actions">
        <button class="cms-btn cms-btn--primary" :disabled="busy" @click="confirmEnable">
          {{ busy ? '啟用中…' : '確認啟用' }}
        </button>
        <button class="cms-btn" :disabled="busy" @click="cancelSetup">取消</button>
      </div>
    </div>

    <!-- 恢復碼展示 -->
    <div v-else-if="view === 'recovery'" class="cms-card">
      <h2 class="cms-card-title">一次性恢復碼</h2>
      <div class="cms-alert cms-alert--warn">
        <strong>請立即保存</strong>
        <p>這些恢復碼只顯示這一次，關閉後無法再查看。每組恢復碼只能使用一次，用於無法取得動態口令時登入。</p>
      </div>
      <ul class="mfa-codes">
        <li v-for="(item, i) in recoveryCodes" :key="i">
          <code>{{ item }}</code>
        </li>
      </ul>
      <div class="mfa-actions">
        <button class="cms-btn" @click="copy(recoveryCodes.join('\n'), 'codes')">
          {{ copied === 'codes' ? '已複製' : '複製全部' }}
        </button>
        <button class="cms-btn cms-btn--primary" @click="finishRecovery">我已保存，完成</button>
      </div>
    </div>

    <!-- 關閉 / 重設恢復碼驗證碼對話框 -->
    <div v-if="promptAction" class="mfa-mask" @click.self="closePrompt">
      <div class="mfa-dialog" role="dialog" aria-modal="true">
        <h2 class="mfa-dialog__title">
          {{ promptAction === 'disable' ? '關閉二次驗證' : '重設恢復碼' }}
        </h2>
        <p class="mfa-dialog__desc">
          請輸入目前驗證器 App 的動態口令，或使用一組恢復碼以確認身分。
        </p>
        <input
          v-model="promptCode"
          class="cms-input"
          type="text"
          maxlength="32"
          placeholder="動態口令或恢復碼"
        />
        <div class="mfa-dialog__btns">
          <button
            class="cms-btn"
            :class="promptAction === 'disable' ? 'cms-btn--danger' : 'cms-btn--primary'"
            :disabled="busy"
            @click="submitPrompt"
          >
            {{ busy ? '處理中…' : promptAction === 'disable' ? '確認關閉' : '確認重設' }}
          </button>
          <button class="cms-btn" :disabled="busy" @click="closePrompt">取消</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mfa-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mfa-desc {
  margin: 4px 0 16px;
  font-size: 13px;
  line-height: 1.7;
  color: #4b5563;
}

.mfa-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.mfa-steps {
  margin: 0 0 16px;
  padding-left: 20px;
  font-size: 13px;
  color: #374151;
}

.mfa-steps > li {
  margin-bottom: 16px;
}

.mfa-step-title {
  margin-bottom: 8px;
  font-weight: 600;
}

.mfa-qr {
  display: block;
  padding: 10px;
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius-sm);
  background: #fff;
}

.mfa-secret {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mfa-secret__code {
  padding: 6px 10px;
  font-size: 14px;
  letter-spacing: 1px;
  background: #f5f7fa;
  border: 1px solid var(--cms-line);
  border-radius: 6px;
  user-select: all;
}

.mfa-code {
  max-width: 160px;
  letter-spacing: 4px;
  font-variant-numeric: tabular-nums;
}

.mfa-codes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px 16px;
  margin: 12px 0 16px;
  padding: 16px;
  list-style: none;
  background: #f9fafb;
  border: 1px dashed #d1d5db;
  border-radius: var(--cms-radius-sm);
}

.mfa-codes code {
  font-size: 14px;
  letter-spacing: 1px;
}

.mfa-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(3px);
}

.mfa-dialog {
  width: 400px;
  max-width: 92vw;
  padding: 22px;
  background: var(--cms-surface);
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius);
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.24);
}

.mfa-dialog__title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 700;
  color: #111827;
}

.mfa-dialog__desc {
  margin: 0 0 14px;
  font-size: 13px;
  color: #6b7280;
}

.mfa-dialog__btns {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}
</style>
