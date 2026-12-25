<script setup lang="ts">
/**
 * 后台登录页（/admin/login）。
 * - 不使用前台 layout（layout: false），避免带上 Header / Footer / WhatsApp 浮钮
 * - 提交到 POST /api/admin/auth/login，成功后跳 /admin
 * - 已在登录态则直接跳 /admin（避免重复登录）
 */
import type { AdminUserInfo } from '../../../shared/cms/permissions'

definePageMeta({ layout: false })

useHead({
  title: '登入 | 旅遊360 CMS',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

const username = ref('')
const password = ref('')
const errorMessage = ref('')
const submitting = ref(false)

onMounted(async () => {
  try {
    await $fetch<{ user: AdminUserInfo }>('/api/admin/auth/me')
    await navigateTo('/admin')
  } catch {
    // 未登录属正常情况，留在登录页
  }
})

async function handleSubmit() {
  if (submitting.value) return
  errorMessage.value = ''

  if (!username.value.trim() || !password.value) {
    errorMessage.value = '請輸入帳號與密碼'
    return
  }

  submitting.value = true
  try {
    await $fetch('/api/admin/auth/login', {
      method: 'POST',
      body: { username: username.value.trim(), password: password.value }
    })
    await navigateTo('/admin')
  } catch (err: unknown) {
    const data = (err as { data?: { message?: string } })?.data
    errorMessage.value = data?.message || '登入失敗，請稍後再試'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <form class="login-card" @submit.prevent="handleSubmit">
      <h1 class="title">旅遊360 <span class="tag">CMS</span></h1>
      <p class="subtitle">後台管理系統</p>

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

      <label class="field">
        <span class="label">密碼</span>
        <input
          v-model="password"
          class="input"
          type="password"
          name="password"
          autocomplete="current-password"
          placeholder="請輸入密碼"
          maxlength="200"
        />
      </label>

      <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>

      <button class="submit" type="submit" :disabled="submitting">
        {{ submitting ? '登入中…' : '登入' }}
      </button>
    </form>
  </div>
</template>

<style scoped>
/*
 * 说明：全站根字号被前台设为 22px（方便正文阅读），后台界面统一用 px，
 * 并在 .login-page 上重置 14px，避免字号被前台放大。
 */
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  font-size: 14px;
  background: #f5f7fa;
  color: #1f2937;
}

.login-card {
  width: 100%;
  max-width: 360px;
  padding: 32px 28px 28px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
  color: #111827;
}

.tag {
  margin-left: 6px;
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 600;
  color: #2563eb;
  border: 1px solid #bfdbfe;
  border-radius: 4px;
  vertical-align: 3px;
}

.subtitle {
  margin: 6px 0 24px;
  font-size: 13px;
  color: #6b7280;
}

.field {
  display: block;
  margin-bottom: 16px;
}

.label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  color: #374151;
}

.input {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  font-size: 14px;
  color: #111827;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s ease;
}

.input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.error {
  margin: -4px 0 14px;
  font-size: 13px;
  color: #dc2626;
}

.submit {
  width: 100%;
  height: 40px;
  margin-top: 4px;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: #111827;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.submit:hover:not(:disabled) {
  background: #1f2937;
}

.submit:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
</style>
