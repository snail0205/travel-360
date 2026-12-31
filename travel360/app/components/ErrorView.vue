<script setup lang="ts">
/**
 * 品牌化錯誤頁版面（404 頁面與 500 錯誤共用）。
 * 內頁跳轉由外層決定：頁面用 navigateTo，error.vue 用 clearError。
 */
const props = defineProps<{ statusCode: number }>()
const emit = defineEmits<{ navigate: [to: string] }>()

const isNotFound = computed(() => props.statusCode === 404)
const heading = computed(() => (isNotFound.value ? '找不到此頁面' : '頁面暫時無法載入'))
const description = computed(() =>
  isNotFound.value
    ? '這條路線可能已經下架、更改網址，或你輸入的連結有誤。你可以返回首頁，或從右側的常用入口繼續瀏覽行程。'
    : '系統暫時出現問題，請稍後再試；若持續發生，歡迎透過 WhatsApp 或報名熱線聯絡我們，我們會盡快協助。'
)

// 狀態碼逐位著色，呼應品牌 Logo「360」的紅／黃／藍配色；非 404 一律用墨色
const brandDigitColors = ['#d92b26', '#dd9b1c', '#1b7ec2'] as const
const digits = computed(() =>
  String(props.statusCode)
    .split('')
    .map((digit, index) => ({
      digit,
      color: isNotFound.value ? brandDigitColors[index % brandDigitColors.length] : 'var(--color-text)'
    }))
)

// 常用入口（與頁首導航保持一致）
const quickLinks = [
  { label: '旅行團', desc: '瀏覽最新出發線路', to: '/category' },
  { label: '高鐵', desc: '高鐵沿線城市精選', to: '/high-speed-rail' },
  { label: '廣東短線', desc: '週末兩日輕鬆出發', to: '/#guangdong' },
  { label: '旅遊攻略', desc: '目的地玩法與交通整理', to: '/#blog' },
  { label: '分行地址', desc: '各區門市與營業時間', to: '/branches' },
  { label: '關於我們', desc: '集團背景與牌照資訊', to: '/about-us' }
]

const whatsappHref =
  'https://api.whatsapp.com/send/?phone=85267374688&text=%E4%BD%A0%E5%A5%BD%EF%BC%8C%E6%88%91%E8%A6%81%E8%AB%AE%E8%A9%A2&type=phone_number&app_absent=0'

function go(to: string) {
  emit('navigate', to)
}
</script>

<template>
  <div class="error-page">
    <header class="error-header">
      <div class="container error-header__inner">
        <a href="/" class="error-logo" aria-label="旅遊360 首頁" @click.prevent="go('/')">
          <NuxtImg
            src="/images/travel-360-logo.webp"
            alt="旅遊360 Travel 360 · 灃順集團"
            width="160"
            height="87"
            sizes="160px"
            loading="eager"
          />
        </a>

        <div class="error-contact">
          <a href="tel:21277577" data-track-placement="error-page">
            報名熱線 <strong>2127 7577</strong>
          </a>
          <span class="divider" aria-hidden="true" />
          <a
            :href="whatsappHref"
            class="error-contact__wa"
            target="_blank"
            rel="noopener noreferrer"
            data-track-placement="error-page"
          >
            WhatsApp <strong>6737 4688</strong>
          </a>
        </div>
      </div>
    </header>

    <main class="error-main">
      <div class="container error-grid">
        <section class="error-copy">
          <p class="error-tag">HTTP {{ statusCode }}</p>
          <p class="error-code" aria-hidden="true">
            <span v-for="(item, index) in digits" :key="index" :style="{ color: item.color }">
              {{ item.digit }}
            </span>
          </p>
          <h1 class="error-title">{{ heading }}</h1>
          <p class="error-desc">{{ description }}</p>

          <div class="error-actions">
            <button type="button" class="btn btn-primary" @click="go('/')">
              <UIcon name="i-lucide-house" />
              返回首頁
            </button>
            <button type="button" class="btn btn-outline" @click="go('/category')">
              <UIcon name="i-lucide-search" />
              瀏覽旅行團
            </button>
            <a
              :href="whatsappHref"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-whatsapp"
              data-track-placement="error-page"
            >
              <UIcon name="i-lucide-message-circle" />
              WhatsApp 查詢
            </a>
          </div>
        </section>

        <aside class="error-aside" aria-label="常用入口">
          <h2 class="aside-title">或許你在找</h2>
          <ul class="quick-links">
            <li v-for="link in quickLinks" :key="link.to">
              <a :href="link.to" class="quick-link" @click.prevent="go(link.to)">
                <span class="quick-link__label">{{ link.label }}</span>
                <span class="quick-link__desc">{{ link.desc }}</span>
                <UIcon name="i-lucide-arrow-up-right" class="quick-link__icon" />
              </a>
            </li>
          </ul>
        </aside>
      </div>
    </main>

    <footer class="error-footer">
      <div class="container error-footer__inner">
        <span>旅遊360 灃順集團</span>
        <span>旅行代理商牌照號碼：354516</span>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.error-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
}

/* ===== 頁首：Logo + 聯絡資訊 ===== */
.error-header {
  border-bottom: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
}

.error-header__inner {
  min-height: 84px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.error-logo img {
  display: block;
  height: 52px;
  width: auto;
}

.error-contact {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 0.8125rem;
  color: var(--color-text-light);
  white-space: nowrap;
}

.error-contact a {
  color: var(--color-text-light);
  transition: var(--transition);
}

.error-contact a:hover {
  color: var(--color-primary);
}

.error-contact strong {
  margin-left: 4px;
  font-weight: 700;
  color: var(--color-text);
}

.error-contact .divider {
  width: 1px;
  height: 14px;
  background: var(--color-border);
}

/* ===== 主要內容：左側文案 + 右側常用入口 ===== */
.error-main {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 56px 0 64px;
}

.error-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  align-items: center;
  gap: 72px;
}

.error-tag {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.error-tag::before {
  content: '';
  width: 24px;
  height: 2px;
  border-radius: 2px;
  background: var(--color-primary);
}

.error-code {
  display: flex;
  margin: 10px 0 0;
  font-size: clamp(5rem, 8.5vw, 7.5rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.error-title {
  margin: 18px 0 0;
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.35;
  color: var(--color-text);
}

.error-desc {
  max-width: 30em;
  margin: 14px 0 0;
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.error-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 24px;
  font-size: 0.9375rem;
  font-weight: 600;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
  text-decoration: none;
  transition: var(--transition);
}

.btn-primary {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}

.btn-primary:hover {
  background: var(--color-primary-dark);
  border-color: var(--color-primary-dark);
}

.btn-outline {
  background: var(--color-bg-white);
  border-color: var(--color-border);
  color: var(--color-text);
}

.btn-outline:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.btn-whatsapp {
  background: var(--color-bg-white);
  border-color: #cfe6d5;
  color: #15803d;
}

.btn-whatsapp:hover {
  background: #f1faf3;
  border-color: #15803d;
}

/* ===== 右側：常用入口面板 ===== */
.error-aside {
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 26px 26px 10px;
}

.aside-title {
  margin: 0 0 6px;
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text);
}

.quick-links {
  margin: 0;
  padding: 0;
  list-style: none;
}

.quick-links li + li {
  border-top: 1px solid var(--color-border-light);
}

.quick-link {
  display: grid;
  grid-template-columns: 5.5em minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 14px 2px;
  text-decoration: none;
  transition: var(--transition);
}

.quick-link__label {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-text);
  transition: var(--transition);
}

.quick-link__desc {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quick-link__icon {
  width: 18px;
  height: 18px;
  color: var(--color-text-muted);
  transition: var(--transition);
}

.quick-link:hover .quick-link__label {
  color: var(--color-primary);
}

.quick-link:hover .quick-link__icon {
  color: var(--color-primary);
  transform: translate(2px, -2px);
}

/* ===== 頁尾：集團與牌照 ===== */
.error-footer {
  border-top: 1px solid var(--color-border);
}

.error-footer__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

/* ===== 響應式 ===== */
@media (max-width: 1200px) {
  .error-grid {
    gap: 48px;
  }
}

@media (max-width: 960px) {
  .error-main {
    padding: 40px 0 56px;
  }

  .error-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 40px;
  }

  .error-aside {
    padding: 22px 22px 8px;
  }
}

@media (max-width: 640px) {
  .error-header__inner {
    min-height: 68px;
  }

  .error-logo img {
    height: 44px;
  }

  .error-contact__wa,
  .error-contact .divider {
    display: none;
  }

  .error-title {
    font-size: 1.5rem;
  }

  .error-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .error-footer__inner {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 16px;
  }
}
</style>
