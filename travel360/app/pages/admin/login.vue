<script setup lang="ts">
/**
 * 後台登入頁（/admin/login）。
 * 版面依設計稿 docs/travel_360_cms_login.html 重構：
 *   - PC：左右兩欄（左 55% 品牌敘事區 / 右 45% 純白登入區），行動端僅保留右欄
 *   - 品牌色採設計稿 green 系（#16A36A）
 *   - 右上角原本的「地球」品牌標記改為公司 Logo 圖檔
 * 功能仍為兩步驟登入：帳號密碼 → （已啟用二次驗證時）動態口令 / 恢復碼
 * - 不使用前台 layout（layout: false），避免帶上 Header / Footer / WhatsApp 浮鈕
 * - 已在登入態則直接跳 /admin（避免重複登入）
 */
import type { AdminUserInfo } from '../../../shared/cms/permissions'
import '~/assets/styles/admin-fonts.css'

definePageMeta({ layout: false })

useHead({
  title: '登入 | 旅遊360 CMS',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

const step = ref<'password' | 'mfa'>('password')
const username = ref('')
const password = ref('')
const code = ref('')
const useRecovery = ref(false)
// 密碼可視切換（設計稿的眼睛按鈕）
const showPassword = ref(false)
// 「記住我的帳號」：僅記憶帳號（不含密碼），存於本機
const rememberAccount = ref(false)
const REMEMBER_KEY = 't360-cms:remember-account'
const challengeToken = ref('')
const errorMessage = ref('')
const submitting = ref(false)
const codeInput = ref<HTMLInputElement | null>(null)

onMounted(async () => {
  try {
    const saved = localStorage.getItem(REMEMBER_KEY)
    if (saved) {
      username.value = saved
      rememberAccount.value = true
    }
  } catch {
    // 隱私模式 / 停用儲存：忽略即可
  }

  try {
    await $fetch<{ user: AdminUserInfo }>('/api/admin/auth/me')
    await navigateTo('/admin')
  } catch {
    // 未登入屬正常情況，留在登入頁
  }
})

function apiMessage(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}

/** 依「記住我的帳號」勾選狀態寫入 / 清除本機記憶 */
function persistAccount() {
  try {
    if (rememberAccount.value) localStorage.setItem(REMEMBER_KEY, username.value.trim())
    else localStorage.removeItem(REMEMBER_KEY)
  } catch {
    // 忽略儲存失敗
  }
}

async function handlePasswordSubmit() {
  if (submitting.value) return
  errorMessage.value = ''

  if (!username.value.trim() || !password.value) {
    errorMessage.value = '請輸入帳號與密碼'
    return
  }

  submitting.value = true
  try {
    const res = await $fetch<{ mfaRequired?: boolean; challengeToken?: string }>(
      '/api/admin/auth/login',
      {
        method: 'POST',
        body: { username: username.value.trim(), password: password.value }
      }
    )
    persistAccount()
    if (res?.mfaRequired && res.challengeToken) {
      challengeToken.value = res.challengeToken
      code.value = ''
      useRecovery.value = false
      step.value = 'mfa'
      await nextTick()
      codeInput.value?.focus()
      return
    }
    await navigateTo('/admin')
  } catch (err) {
    errorMessage.value = apiMessage(err, '登入失敗，請稍後再試')
  } finally {
    submitting.value = false
  }
}

async function handleMfaSubmit() {
  if (submitting.value) return
  errorMessage.value = ''

  if (!code.value.trim()) {
    errorMessage.value = useRecovery.value ? '請輸入恢復碼' : '請輸入動態口令'
    return
  }

  submitting.value = true
  try {
    await $fetch('/api/admin/auth/mfa/verify', {
      method: 'POST',
      body: { challengeToken: challengeToken.value, code: code.value.trim() }
    })
    await navigateTo('/admin')
  } catch (err) {
    errorMessage.value = apiMessage(err, '驗證失敗，請重新登入')
  } finally {
    submitting.value = false
  }
}

function backToPassword() {
  step.value = 'password'
  code.value = ''
  errorMessage.value = ''
}
</script>

<template>
  <div class="login-shell">
    <!-- 左欄：品牌敘事（設計稿 left section；行動端隱藏） -->
    <aside class="login-aside">
      <div class="aside-top">
        <span class="dot" aria-hidden="true" />
        <span class="aside-note">Travel 360 Workspace</span>
      </div>

      <div class="aside-center">
        <div class="aside-figure">
          <NuxtImg
            src="/images/cms-login-illustration.webp"
            alt="內容管理示意圖"
            width="1200"
            height="896"
            sizes="(min-width: 1024px) 560px, 480px"
            loading="eager"
          />
        </div>

        <div class="aside-copy">
          <h2>打造更高效的內容管理體驗</h2>
          <p>讓每一個旅遊產品與品牌故事，都能輕鬆管理與呈現。</p>
        </div>
      </div>

      <div class="aside-bottom">
        <span class="aside-note">A better workspace for managing travel content.</span>
      </div>
    </aside>

    <!-- 右欄：登入介面（設計稿 right section） -->
    <main class="login-main">
      <!-- 品牌標記：設計稿此處為地球 icon，改為公司 Logo -->
      <header class="brand">
        <NuxtImg
          src="/images/travel-360-logo.webp"
          alt="旅遊360 Travel 360 · 灃順集團"
          class="brand-logo"
          width="160"
          height="87"
          sizes="160px"
          loading="eager"
        />
        <p class="brand-badge">CMS</p>
      </header>
      <p class="brand-sub">內容管理系統</p>

      <!-- ===== 步驟一：帳號密碼 ===== -->
      <section v-if="step === 'password'" class="form-area">
        <div class="form-head">
          <h1>歡迎回來</h1>
          <p>登入您的帳戶，開始管理網站內容。</p>
        </div>

        <div v-if="errorMessage" class="alert" role="alert">
          <UIcon name="i-lucide-circle-alert" class="alert-icon" />
          <span>{{ errorMessage }}</span>
        </div>

        <form class="form" novalidate @submit.prevent="handlePasswordSubmit">
          <label class="field">
            <span class="label">帳號</span>
            <input
              v-model="username"
              class="input"
              type="text"
              name="username"
              autocomplete="username"
              placeholder="請輸入帳號"
              maxlength="64"
              autofocus
            />
          </label>

          <div class="field">
            <label class="label" for="cms-password">密碼</label>
            <div class="input-affix">
              <input
                id="cms-password"
                v-model="password"
                class="input"
                :type="showPassword ? 'text' : 'password'"
                name="password"
                autocomplete="current-password"
                placeholder="請輸入密碼"
                maxlength="200"
              />
              <button
                type="button"
                class="affix-btn"
                :aria-label="showPassword ? '隱藏密碼' : '顯示密碼'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <UIcon :name="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'" />
              </button>
            </div>
          </div>

          <label class="checkbox">
            <input v-model="rememberAccount" type="checkbox" name="remember" />
            <span>記住我的帳號</span>
          </label>

          <div class="actions">
            <button class="submit" type="submit" :disabled="submitting">
              <UIcon v-if="submitting" name="i-lucide-loader-circle" class="spin" />
              <span>{{ submitting ? '登入中…' : '登入系統' }}</span>
            </button>
          </div>
        </form>
      </section>

      <!-- ===== 步驟二：二次驗證 ===== -->
      <section v-else class="form-area">
        <div class="form-head">
          <h1>二次驗證</h1>
          <p>
            {{ useRecovery ? '請輸入其中一組未使用的恢復碼' : '請輸入驗證器 App 顯示的 6 位動態口令' }}
          </p>
        </div>

        <div v-if="errorMessage" class="alert" role="alert">
          <UIcon name="i-lucide-circle-alert" class="alert-icon" />
          <span>{{ errorMessage }}</span>
        </div>

        <form class="form" novalidate @submit.prevent="handleMfaSubmit">
          <label class="field">
            <span class="label">{{ useRecovery ? '恢復碼' : '動態口令' }}</span>
            <input
              ref="codeInput"
              v-model="code"
              class="input"
              :class="{ 'input--code': !useRecovery }"
              type="text"
              name="code"
              :inputmode="useRecovery ? 'text' : 'numeric'"
              autocomplete="one-time-code"
              :placeholder="useRecovery ? '如 ABCDE-FGHJK' : '6 位數字'"
              maxlength="32"
            />
          </label>

          <div class="actions">
            <button class="submit" type="submit" :disabled="submitting">
              <UIcon v-if="submitting" name="i-lucide-loader-circle" class="spin" />
              <span>{{ submitting ? '驗證中…' : '驗證並登入' }}</span>
            </button>
          </div>

          <div class="links">
            <button type="button" class="link" @click="useRecovery = !useRecovery">
              {{ useRecovery ? '使用動態口令' : '使用恢復碼' }}
            </button>
            <button type="button" class="link" @click="backToPassword">返回上一步</button>
          </div>
        </form>
      </section>

      <footer class="login-footer">
        <p>© 2026 Travel 360. All rights reserved.</p>
      </footer>
    </main>
  </div>
</template>

<style scoped>
/*
 * 設計稿色彩 / 尺寸對應（docs/travel_360_cms_login.html）：
 *   brand-green #16A36A｜hover #128A59｜pressed #0F754B｜ring #D1F0E0
 *   light-green #EAF6EF｜surface-bg #F7F9F7｜border-subtle #E6EBE7
 *   text-dark #202923｜secondary #7B8580｜error #BA1A1A / #FFEDEA / #410002
 * 後台統一用 px，並在此重置字級，避免被前台 22px 根字級放大。
 */
.login-shell {
  --brand-green: #16a36a;
  --brand-green-hover: #128a59;
  --brand-green-pressed: #0f754b;
  --brand-green-ring: #d1f0e0;
  --light-green: #eaf6ef;
  --surface-bg: #f7f9f7;
  --border-subtle: #e6ebe7;
  --text-dark: #202923;
  --text-secondary: #7b8580;
  --text-variant: #59605a;
  --error: #ba1a1a;
  --error-container: #ffedea;
  --error-text: #410002;

  min-height: 100vh;
  display: grid;
  grid-template-columns: 1fr;
  font-size: 14px;
  font-family: 'Google Sans', 'Noto Sans TC Variable', 'PingFang HK',
    'Microsoft JhengHei', 'Microsoft YaHei', system-ui, -apple-system, 'Segoe UI',
    Roboto, sans-serif;
  color: var(--text-dark);
  background: #fff;
}

.login-shell :where(button, input) {
  font-family: inherit;
}

/* ===== 左欄：品牌敘事 ===== */
.login-aside {
  display: none;
  flex-direction: column;
  justify-content: space-between;
  padding: 32px;
  background: var(--surface-bg);
  border-right: 1px solid var(--border-subtle);
}

.aside-top,
.aside-bottom {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brand-green);
}

.aside-note {
  font-size: 15px;
  line-height: 16px;
  letter-spacing: 0.1px;
  color: var(--text-variant);
}

.aside-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: auto 0;
  padding: 24px 0;
}

.aside-figure {
  width: 100%;
  max-width: 576px;
  padding: 16px;
  background: var(--light-green);
  border: 1px solid var(--border-subtle);
  border-radius: 12px;
}

.aside-figure :deep(img) {
  display: block;
  width: 100%;
  height: auto;
}

.aside-copy {
  width: 100%;
  max-width: 576px;
  margin-top: 32px;
}

.aside-copy h2 {
  margin: 0;
  font-size: 20px;
  line-height: 28px;
  font-weight: 600;
  color: var(--text-dark);
  text-wrap: balance;
}

.aside-copy p {
  margin: 8px 0 0;
  font-size: 15px;
  line-height: 24px;
  color: var(--text-variant);
  text-wrap: pretty;
}

/* ===== 右欄：登入介面 ===== */
.login-main {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 100vh;
  padding: 32px 24px;
  background: #fff;
}

/* 品牌區：原設計稿的地球 icon 換成公司 Logo */
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-logo {
  display: block;
  height: 46px;
  width: auto;
}

/* CMS 字樣：純文字綠字，無底色（原設計稿為膠囊標籤） */
.brand-badge {
  margin: 0;
  font-size: 20px;
  line-height: 14px;
  font-weight: 600;
  letter-spacing: 0.4px;
  color: var(--brand-green);
}

.brand-sub {
  margin: 8px 0 0;
  font-size: 14px;
  line-height: 20px;
  color: var(--text-variant);
}

.form-area {
  width: 100%;
  max-width: 448px;
  margin: 0 auto;
  padding: 32px 0;
}

.form-head {
  margin-bottom: 32px;
}

.form-head h1 {
  margin: 0;
  font-size: 26px;
  line-height: 34px;
  font-weight: 600;
  letter-spacing: -0.1px;
  color: var(--text-dark);
  text-wrap: balance;
}

.form-head p {
  margin: 8px 0 0;
  font-size: 15px;
  line-height: 24px;
  color: var(--text-variant);
  text-wrap: pretty;
}

/* 錯誤提示 */
.alert {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 24px;
  padding: 12px 16px;
  font-size: 14px;
  line-height: 20px;
  color: var(--error-text);
  background: var(--error-container);
  border: 1px solid var(--error);
  border-radius: 8px;
}

.alert-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  margin-top: 1px;
  color: var(--error);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.label {
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: var(--text-dark);
}

.input {
  width: 100%;
  padding: 12px 16px;
  font-size: 15px;
  line-height: 24px;
  color: var(--text-dark);
  background: #fff;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  outline: none;
  box-sizing: border-box;
  transition: border-color 150ms ease-out, box-shadow 150ms ease-out;
}

.input::placeholder {
  color: var(--text-secondary);
}

.input:focus {
  border-color: var(--brand-green);
  box-shadow: 0 0 0 4px var(--brand-green-ring);
}

.input--code {
  letter-spacing: 4px;
  font-variant-numeric: tabular-nums;
}

/* 密碼欄右側的眼睛按鈕 */
.input-affix {
  position: relative;
  display: flex;
  align-items: center;
}

.input-affix .input {
  padding-right: 48px;
}

.affix-btn {
  position: absolute;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: var(--text-variant);
  background: none;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: color 150ms ease-out, background-color 150ms ease-out;
}

.affix-btn :deep(svg) {
  width: 18px;
  height: 18px;
}

.affix-btn:hover {
  color: var(--text-dark);
  background: var(--surface-bg);
}

.checkbox {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  line-height: 20px;
  color: var(--text-variant);
  cursor: pointer;
  user-select: none;
}

.checkbox input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--brand-green);
}

.actions {
  padding-top: 4px;
}

.submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 12px 24px;
  font-size: 15px;
  line-height: 20px;
  font-weight: 500;
  color: #fff;
  background: var(--brand-green);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 150ms ease-out;
}

.submit:hover:not(:disabled) {
  background: var(--brand-green-hover);
}

.submit:active:not(:disabled) {
  background: var(--brand-green-pressed);
}

.submit:focus-visible {
  outline: none;
  box-shadow: 0 0 0 4px var(--brand-green-ring);
}

.submit:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.spin,
.spin :deep(svg) {
  width: 16px;
  height: 16px;
  animation: cms-login-spin 0.9s linear infinite;
}

.submit :deep(svg) {
  width: 16px;
  height: 16px;
}

@keyframes cms-login-spin {
  to {
    transform: rotate(360deg);
  }
}

.links {
  display: flex;
  justify-content: space-between;
}

.link {
  padding: 0;
  font-size: 14px;
  color: var(--brand-green);
  background: none;
  border: none;
  cursor: pointer;
}

.link:hover {
  text-decoration: underline;
}

.login-footer {
  width: 100%;
  max-width: 448px;
  margin: 0 auto;
  padding-bottom: 4px;
}

.login-footer p {
  margin: 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--text-variant);
}

/* ===== 響應式（設計稿：md 44/56、lg 55/45） ===== */
@media (min-width: 768px) {
  .login-shell {
    grid-template-columns: 44% 56%;
  }

  .login-aside {
    display: flex;
  }

  .login-main {
    padding: 32px;
  }
}

@media (min-width: 1024px) {
  .login-shell {
    grid-template-columns: 55% 45%;
  }

  .login-aside {
    padding: 48px;
  }

  .login-main {
    padding: 32px 48px;
  }

  .form-head h1 {
    font-size: 30px;
    line-height: 40px;
    letter-spacing: -0.2px;
  }
}
</style>
