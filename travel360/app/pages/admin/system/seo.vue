<script setup lang="ts">
/**
 * SEO / GEO 設置（/admin/system/seo/*）。
 *
 * 這裡是「SEO / GEO 設置」的父級工作台外殼：負責載入 / 儲存 / 發佈 / 撤回整份
 * cms_modules.key='seo' 的草稿，並把狀態、Toast、跨頁導航 provide 給 6 個子頁面
 * （總覽與體檢 / 基礎與 SERP 呈現 / 內容與實體規則 / 結構化與 GEO 源 /
 * 抓取與引用監測 / 問題審計）。子頁面各自對應一條獨立路由，可從側邊欄二級選單直接進入。
 */
import '~/assets/styles/admin-seo.css'
import { formatHkTime } from '~/composables/useGlobalSettings'
import { SEO_BASE_PATH, seoPath, useSeoConfig, type SeoViewKey } from '~/composables/useSeoConfig'

definePageMeta({ layout: 'admin' })
useHead({ title: 'SEO / GEO 設置 | 旅遊360 CMS' })

const route = useRoute()

// --- 共享狀態：整個 SEO 工作台只有這一份草稿，子頁面透過 inject 取用 ---
const seo = useSeoConfig()
provide('seo-state', seo)

const {
  dirty,
  version,
  publishedAt,
  busy,
  isPublished,
  errorMessage,
  fieldIssues,
  successMessage,
  loading,
  saveDraft,
  publish,
  retract,
  resetChanges
} = seo

// --- 輕量 Toast ---
const toastMessage = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined

function showToast(message: string) {
  toastMessage.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastMessage.value = ''
  }, 2800)
}
provide('seo-toast', showToast)

// --- 跨子頁導航（總覽矩陣 / 問題隊列點擊時用）---
provide('seo-navigate', (key: SeoViewKey, issueId?: string) => {
  return navigateTo({ path: seoPath(key), query: issueId ? { issue: issueId } : {} })
})

// --- 全站體檢重新掃描 ---
async function handleScan() {
  const data = await seo.fetchOverview(false)
  if (data) {
    const total = data.issues.reduce((sum, issue) => sum + issue.count, 0)
    showToast(total > 0 ? `已完成全站體檢，共 ${total} 項待修復` : '已完成全站體檢，未發現問題')
  }
}
provide('seo-scan', handleScan)

onMounted(() => {
  void seo.load()
})

onBeforeUnmount(() => {
  if (toastTimer) clearTimeout(toastTimer)
})

// 進入裸路徑時導向預設子頁；放在 provide 之後以確保 provide 在同步階段完成。
if (route.path.replace(/\/+$/, '') === SEO_BASE_PATH) {
  await navigateTo(seoPath('overview'), { replace: true })
}
</script>

<template>
  <div class="seo-app">
    <div class="seo-workspace">
      <!-- Workspace sticky header -->
      <header class="seo-workspace-head">
        <div class="seo-workspace-left">
          <span class="seo-last-saved">
            {{ publishedAt ? `上次發佈：${formatHkTime(publishedAt)}` : '尚未發佈' }}
          </span>
          <span v-if="dirty" class="seo-dirty-pill">
            <i class="seo-dot is-warn"></i>
            未儲存變更
          </span>
        </div>

        <div class="seo-actions">
          <button
            v-if="dirty"
            type="button"
            class="seo-btn seo-btn--ghost"
            :disabled="busy"
            @click="resetChanges"
          >
            放棄變更
          </button>
          <button type="button" class="seo-btn" :disabled="busy || (!dirty && version > 0)" @click="saveDraft()">
            {{ busy ? '處理中…' : '儲存草稿' }}
          </button>
          <button type="button" class="seo-btn seo-btn--primary" :disabled="busy" @click="publish">
            <UIcon name="i-lucide-check" class="seo-btn-icon" />
            發佈配置
          </button>
          <button v-if="isPublished" type="button" class="seo-btn seo-btn--danger" :disabled="busy" @click="retract">
            撤回
          </button>
        </div>
      </header>

      <!-- Alerts -->
      <div v-if="errorMessage || fieldIssues.length || successMessage" class="seo-alerts">
        <div v-if="errorMessage" class="seo-alert seo-alert--error">
          {{ errorMessage }}
          <ul v-if="fieldIssues.length">
            <li v-for="(issue, i) in fieldIssues" :key="i">
              <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
            </li>
          </ul>
        </div>
        <div v-if="!errorMessage && fieldIssues.length" class="seo-alert seo-alert--warn">
          <strong>校驗提示</strong>
          <ul>
            <li v-for="(issue, i) in fieldIssues" :key="i">
              <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
            </li>
          </ul>
        </div>
        <div v-if="successMessage" class="seo-alert seo-alert--ok">{{ successMessage }}</div>
      </div>

      <div v-if="loading" class="seo-loading">載入中…</div>

      <NuxtPage v-else />
    </div>

    <Transition name="seo-toast">
      <div v-if="toastMessage" class="seo-toast" role="status">
        <UIcon name="i-lucide-check-circle-2" class="seo-toast-icon" />
        <span>{{ toastMessage }}</span>
      </div>
    </Transition>
  </div>
</template>
