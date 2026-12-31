<script setup lang="ts">
/**
 * WhatsApp 諮詢按鈕（/admin/system/whatsapp）。
 *
 * 維護前台浮動 WhatsApp 按鈕的諮詢號碼與預填問候語（見需求文檔 §7.2）：
 * 運營只填國際區號手機號 + 問候語，系統自動生成 wa.me 連結，不需手拼 URL。
 *
 * 資料落點：cms_modules.key='global' 的 contacts 中 type='whatsapp' 的項
 * （與 /admin/decor/global 同一份文檔），因此本頁讀寫整份文檔、只渲染 WhatsApp 相關卡片。
 * 前台浮動按鈕取「第一個啟用的 WhatsApp 聯絡方式」。
 */
import { useGlobalSettings, whatsappHref, contactDigits, formatHkTime } from '~/composables/useGlobalSettings'

definePageMeta({ layout: 'admin' })
useHead({ title: 'WhatsApp 諮詢按鈕 | 旅遊360 CMS' })

const {
  form,
  publishedAt,
  updatedAt,
  loading,
  busy,
  errorMessage,
  fieldIssues,
  successMessage,
  dirty,
  isPublished,
  load,
  saveDraft,
  publish,
  retract
} = useGlobalSettings()

/** WhatsApp 類型的聯絡方式（保留在 form.contacts 中的原始索引，方便刪除） */
const waRows = computed(() =>
  form.value.contacts.map((c, index) => ({ c, index })).filter(row => row.c.type === 'whatsapp')
)

/** 前台浮動按鈕實際使用的第一個啟用項 */
const primary = computed(() => form.value.contacts.find(c => c.type === 'whatsapp' && c.enabled !== false) || null)

const previewLink = computed(() =>
  primary.value ? whatsappHref(primary.value.number, primary.value.greeting) : ''
)

const previewSafe = computed(() => /^https:\/\//i.test(previewLink.value))

function addWhatsApp() {
  // 取現有最大 sort + 1，避免刪除後再新增造成 sort 重複、排序不穩定
  const nextSort = form.value.contacts.reduce((max, c) => Math.max(max, c.sort ?? 0), -1) + 1
  form.value.contacts.push({
    id: `contact-${Date.now()}`,
    name: 'WhatsApp 諮詢',
    type: 'whatsapp',
    label: 'WhatsApp 查詢',
    number: '85267374688',
    greeting: '你好，我想查詢旅遊產品及報名詳情。',
    icon: null,
    sort: nextSort,
    enabled: true
  })
}

function removeAt(index: number) {
  form.value.contacts.splice(index, 1)
}

onMounted(load)
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <h1 class="cms-page-title">WhatsApp 諮詢按鈕</h1>
      <div class="status">
        <span class="cms-badge" :class="isPublished ? 'cms-badge--published' : 'cms-badge--draft'">
          {{ isPublished ? '已發佈' : '未發佈' }}
        </span>
        <span v-if="dirty" class="dirty">有未儲存的修改</span>
      </div>
    </div>

    <div v-if="loading" class="cms-card cms-empty">載入中…</div>

    <template v-else>
      <div v-if="errorMessage" class="cms-errors">{{ errorMessage }}</div>
      <!-- 校驗提示：有錯誤時顯示 error，發布成功但帶 warning 時也單獨顯示（不依賴 errorMessage） -->
      <div v-if="fieldIssues.length" class="cms-alert cms-alert--warn">
        <strong>校驗提示</strong>
        <ul>
          <li v-for="(issue, i) in fieldIssues" :key="i">
            <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
          </li>
        </ul>
      </div>
      <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>

      <div class="cms-card">
        <div class="action-bar">
          <button class="cms-btn cms-btn--primary" :disabled="busy || !dirty" @click="saveDraft()">
            {{ busy ? '處理中…' : '儲存草稿' }}
          </button>
          <button class="cms-btn" :disabled="busy || (isPublished && !dirty)" @click="publish">發佈</button>
          <button class="cms-btn cms-btn--danger" :disabled="busy || !isPublished" @click="retract">撤回</button>
          <span class="meta">上次發佈：{{ formatHkTime(publishedAt) }}　·　最近儲存：{{ formatHkTime(updatedAt) }}</span>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">WhatsApp 諮詢設定</h2>
        <div v-if="!waRows.length" class="cms-empty">尚未設定 WhatsApp 諮詢號碼，前台將回退到內建號碼。</div>

        <div v-for="row in waRows" :key="row.c.id" class="row-card">
          <div class="cms-row">
            <div class="cms-col cms-field">
              <label class="cms-label">名稱</label>
              <input v-model="row.c.name" class="cms-input" type="text" maxlength="40" placeholder="如 WhatsApp 報名" />
            </div>
            <div class="cms-col cms-field">
              <label class="cms-label">顯示文案</label>
              <input v-model="row.c.label" class="cms-input" type="text" maxlength="40" placeholder="如 852 6737 4688 或 WhatsApp 查詢" />
            </div>
            <div class="cms-col cms-field">
              <label class="cms-label">號碼（含國際區號）</label>
              <input v-model="row.c.number" class="cms-input" type="text" maxlength="30" placeholder="如 85267374688" />
            </div>
            <div class="cms-col end">
              <label class="cms-checkbox">
                <input v-model="row.c.enabled" type="checkbox" />
                啟用
              </label>
              <button class="cms-btn cms-btn--sm cms-btn--danger" @click="removeAt(row.index)">刪除</button>
            </div>
          </div>
          <div class="cms-row">
            <div class="cms-col cms-field wide">
              <label class="cms-label">預填問候語</label>
              <input
                v-model="row.c.greeting"
                class="cms-input"
                type="text"
                maxlength="80"
                placeholder="你好，我想查詢旅遊產品及報名詳情。"
              />
            </div>
          </div>
          <div class="cms-hint">
            生成連結：<code>{{ whatsappHref(row.c.number, row.c.greeting) || '（號碼為空）' }}</code>
          </div>
        </div>

        <button class="cms-btn" @click="addWhatsApp">＋ 新增 WhatsApp 諮詢號碼</button>
        <div class="cms-hint">
          前台浮動按鈕固定取「第一個啟用的 WhatsApp 聯絡方式」，其餘僅作為聯絡方式列表；號碼請填國際區號格式（純數字，如 85267374688）。
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">連結預覽</h2>
        <div v-if="primary && previewLink" class="preview">
          <div><span class="preview__k">號碼：</span>{{ contactDigits(primary.number) || '（空）' }}</div>
          <div><span class="preview__k">問候語：</span>{{ primary.greeting || '（空）' }}</div>
          <div class="preview__link">{{ previewLink }}</div>
          <a
            v-if="previewSafe"
            class="cms-btn cms-btn--sm"
            :href="previewLink"
            target="_blank"
            rel="noopener"
          >
            測試開啟
          </a>
        </div>
        <div v-else class="cms-empty">尚無啟用的 WhatsApp 號碼，前台會回退到內建預設連結。</div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.dirty {
  color: #b45309;
  font-size: 12px;
}

.action-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.meta {
  font-size: 12px;
  color: #6b7280;
  margin-left: 8px;
}

.row-card {
  border: 1px solid #f3f4f6;
  border-radius: 6px;
  padding: 12px 12px 8px;
  margin-bottom: 12px;
  background: #fafafa;
}

.cms-col.wide {
  flex: 2;
}

.cms-col.end {
  flex: 0 0 auto;
  min-width: 120px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding-top: 22px;
}

.preview {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: #374151;
}

.preview__k {
  color: #6b7280;
}

.preview__link {
  word-break: break-all;
  color: #1a0dab;
  font-size: 12px;
}

code {
  padding: 0 3px;
  border-radius: 3px;
  background: #f3f4f6;
  font-size: 12px;
}
</style>
