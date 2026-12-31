<script setup lang="ts">
import type { NuxtError } from '#app'

/**
 * 官網自訂錯誤頁（方案 §9.2 / §16.1；驗收 A18）：
 * - 真實 HTTP 狀態碼由 Nuxt 依 error.statusCode 輸出（404 / 500 …）
 * - 帶 noindex，避免搜尋引擎收錄錯誤路徑
 * - 404：先停留 1 秒，再以 JS 逐點跳動的三點過場，最後導向 /404 頁面
 * - 其餘錯誤（500 …）：直接渲染品牌化錯誤頁
 */
const props = defineProps<{ error: NuxtError }>()
const route = useRoute()

const statusCode = computed(() => Number(props.error?.statusCode) || 500)
const isNotFound = computed(() => statusCode.value === 404)
// 404 且不在 /404 本身：走過場動效再跳轉（避免 /404 出錯時無限循環）
const showRedirecting = computed(() => isNotFound.value && route.path !== '/404')

useHead(() => ({
  title: `${isNotFound.value ? '404 找不到頁面' : '系統錯誤'} | 旅遊360`,
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'description', content: isNotFound.value ? '找不到此頁面' : '頁面暫時無法載入' }
  ]
}))

function onNavigate(to: string) {
  clearError({ redirect: to })
}

// ===== 404 過場：停留 1 秒 → 三點跳動 → 跳到 /404 =====
const WAIT_MS = 1000
const BOUNCE_MS = 1200
const phase = ref<'wait' | 'bounce'>('wait')
const dotsWrap = ref<HTMLElement | null>(null)
let rafId = 0
let timers: ReturnType<typeof setTimeout>[] = []

/** 以 requestAnimationFrame 逐幀計算三點的位移，形成依序起跳的波浪效果 */
function startBounce() {
  const wrap = dotsWrap.value
  if (!wrap) return
  const els = Array.from(wrap.children) as HTMLElement[]
  const startAt = performance.now()

  const frame = (now: number) => {
    const elapsed = now - startAt
    els.forEach((el, index) => {
      // 每顆點延遲 130ms 起跳；|sin| 讓落地後立即再彈起
      const t = elapsed - index * 130
      const y = t <= 0 ? 0 : -Math.abs(Math.sin(t / 130)) * 12
      el.style.transform = `translateY(${y.toFixed(2)}px)`
    })
    if (elapsed < BOUNCE_MS) {
      rafId = requestAnimationFrame(frame)
    } else {
      els.forEach(el => {
        el.style.transform = ''
      })
    }
  }
  rafId = requestAnimationFrame(frame)
}

onMounted(() => {
  if (!showRedirecting.value) return
  timers.push(
    setTimeout(() => {
      phase.value = 'bounce'
      nextTick(startBounce)
    }, WAIT_MS)
  )
  timers.push(
    setTimeout(() => {
      clearError({ redirect: '/404' })
    }, WAIT_MS + BOUNCE_MS)
  )
})

onBeforeUnmount(() => {
  timers.forEach(clearTimeout)
  timers = []
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<template>
  <div v-if="showRedirecting" class="error-transition">
    <NuxtImg
      src="/images/travel-360-logo.webp"
      alt="旅遊360 Travel 360 · 灃順集團"
      class="transition-logo"
      width="160"
      height="87"
      sizes="160px"
      loading="eager"
    />

    <div class="transition-bounce" :class="{ 'is-visible': phase === 'bounce' }">
      <div ref="dotsWrap" class="transition-dots" aria-hidden="true">
        <span class="dot dot--red" />
        <span class="dot dot--amber" />
        <span class="dot dot--blue" />
      </div>
      <p class="transition-text" role="status" aria-live="polite">找不到此頁面，正在跳轉…</p>
    </div>
  </div>

  <ErrorView v-else :status-code="statusCode" @navigate="onNavigate" />
</template>

<style scoped>
.error-transition {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
  padding: 24px;
  background: var(--color-bg);
}

.transition-logo {
  display: block;
  height: 64px;
  width: auto;
}

.transition-bounce {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  min-height: 68px;
  opacity: 0;
  visibility: hidden;
}

.transition-bounce.is-visible {
  opacity: 1;
  visibility: visible;
  transition: opacity 0.2s ease;
}

.transition-dots {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  height: 18px;
}

.dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  will-change: transform;
}

/* 呼應品牌 Logo「360」的紅／黃／藍 */
.dot--red {
  background: #d92b26;
}

.dot--amber {
  background: #dd9b1c;
}

.dot--blue {
  background: #1b7ec2;
}

.transition-text {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

@media (max-width: 640px) {
  .transition-logo {
    height: 52px;
  }
}
</style>
