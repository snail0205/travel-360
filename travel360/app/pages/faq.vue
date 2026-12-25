<template>
  <div class="faq-kb">
    <div class="container">
      <div class="faq-kb__layout">
        <!-- 左側：搜尋 + 分類目錄 -->
        <aside class="kb-side">
          <div class="kb-search">
            <UInput
              v-model="keyword"
              icon="i-lucide-search"
              placeholder="搜尋問題關鍵字"
              size="md"
              class="kb-search__input"
            />
          </div>

          <nav class="kb-nav">
            <div v-for="group in filteredGroups" :key="group.id" class="kb-nav__group">
              <button
                type="button"
                class="kb-nav__cat"
                :class="{ 'kb-nav__cat--active': activeGroupId === group.id }"
                @click="toggleGroup(group.id)"
              >
                <span>{{ group.category }}</span>
                <UIcon
                  :name="isOpen(group.id) ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
                  class="kb-nav__chev"
                />
              </button>

              <ul v-show="isOpen(group.id)" class="kb-nav__list">
                <li v-for="item in group.items" :key="item.id">
                  <a
                    href="#"
                    class="kb-nav__link"
                    :class="{ 'kb-nav__link--active': activeId === item.id }"
                    @click.prevent="scrollTo(item.id)"
                  >
                    {{ item.q }}
                  </a>
                </li>
              </ul>
            </div>
          </nav>
        </aside>

        <!-- 右側：文件內容 -->
        <article class="kb-doc">
          <UBreadcrumb :items="breadcrumbItems" class="kb-crumb" />

          <h1 class="kb-title">常見問題</h1>
          <p class="kb-lead">
            報名預訂、付款安排、行程變動、證件保險與售後服務，一次看清。
          </p>
          <p class="kb-note">本頁為示範內容，實際報名、付款及行程安排以客服確認為準。</p>

          <div v-if="filteredGroups.length" class="kb-toc">
            <p class="kb-toc__label">本頁內容</p>
            <ul class="kb-toc__list">
              <li v-for="group in filteredGroups" :key="group.id">
                <a href="#" @click.prevent="scrollToGroup(group.id)">{{ group.category }}</a>
              </li>
            </ul>
          </div>

          <section
            v-for="group in filteredGroups"
            :id="group.id"
            :key="group.id"
            class="kb-section"
          >
            <h2 class="kb-section__title">{{ group.category }}</h2>

            <div
              v-for="item in group.items"
              :id="item.id"
              :key="item.id"
              class="kb-item"
              data-faq-anchor
            >
              <h3 class="kb-item__q">{{ item.q }}</h3>

              <template v-for="(block, bi) in answerBlocks(item.a)" :key="bi">
                <ul v-if="block.type === 'ul'" class="kb-item__ul">
                  <li v-for="text in block.items" :key="text">{{ text }}</li>
                </ul>
                <p v-else class="kb-item__p">{{ block.text }}</p>
              </template>
            </div>
          </section>

          <p v-if="!filteredGroups.length" class="kb-empty">
            沒有符合「{{ keyword }}」的問題，請嘗試其他關鍵字。
          </p>
        </article>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'
import { faqGroups } from '~/data/faqs'

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// 內容優先取 CMS 已發佈的 FAQ 分組（scope=all），未初始化時回退 app/data/faqs.ts 的內建問答
const { groups: cmsGroups } = useCmsFaq('all', faqGroups)

// 為每個分類與問題建立穩定 id，供側欄目錄與捲動定位使用
const groups = computed(() =>
  cmsGroups.value.map((group, gi) => ({
    ...group,
    id: `faq-group-${gi}`,
    items: group.items.map((item, qi) => ({
      ...item,
      id: `faq-q-${gi}-${qi}`
    }))
  }))
)

const breadcrumbItems: BreadcrumbItem[] = [
  { label: '首頁', to: '/' },
  { label: '常見問題' }
]

// 搜尋：同時比對問題與答案文字
const keyword = ref('')
const normalizedKeyword = computed(() => keyword.value.trim().toLowerCase())

const filteredGroups = computed(() => {
  const kw = normalizedKeyword.value
  if (!kw) return groups.value
  return groups.value
    .map(group => ({
      ...group,
      items: group.items.filter(item =>
        item.q.toLowerCase().includes(kw) || item.a.join(' ').toLowerCase().includes(kw)
      )
    }))
    .filter(group => group.items.length)
})

// 分類展開狀態：預設全部展開，搜尋時只展開有結果的分類
const openGroups = ref<string[]>(groups.value.map(group => group.id))

function isOpen(id: string) {
  return openGroups.value.includes(id)
}

function toggleGroup(id: string) {
  const index = openGroups.value.indexOf(id)
  if (index === -1) openGroups.value.push(id)
  else openGroups.value.splice(index, 1)
}

// 把逐行答案整理為段落與圓點清單（行首為「•」者視為清單項）
type AnswerBlock =
  | { type: 'p'; text: string; items?: undefined }
  | { type: 'ul'; items: string[]; text?: undefined }

function answerBlocks(lines: string[]): AnswerBlock[] {
  const blocks: AnswerBlock[] = []
  let bullets: string[] = []

  const flush = () => {
    if (bullets.length) {
      blocks.push({ type: 'ul', items: bullets })
      bullets = []
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('•')) bullets.push(trimmed.replace(/^•\s*/, ''))
    else {
      flush()
      blocks.push({ type: 'p', text: line })
    }
  }
  flush()

  return blocks
}

// 捲動定位與高亮
const activeId = ref(groups.value[0]?.items[0]?.id ?? '')

const activeGroupId = computed(() => {
  const list = groups.value
  if (list.some(group => group.id === activeId.value)) return activeId.value
  return list.find(group => group.items.some(item => item.id === activeId.value))?.id
    ?? list[0]?.id
})

// CMS 資料載入後（或切換 preview）：重新展開全部分類，並修正當前高亮錨點
watch(groups, (list) => {
  openGroups.value = list.map(group => group.id)
  if (!list.some(group => group.items.some(item => item.id === activeId.value))) {
    activeId.value = list[0]?.items[0]?.id ?? ''
  }
})

// 搜尋關鍵字變動：只展開有結果的分類；清空時展開全部
watch(normalizedKeyword, () => {
  openGroups.value = normalizedKeyword.value
    ? filteredGroups.value.map(group => group.id)
    : groups.value.map(group => group.id)
})

function scrollTo(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY - 100
  window.scrollTo({ top, behavior: 'smooth' })
  activeId.value = id
}

function scrollToGroup(id: string) {
  const group = groups.value.find(item => item.id === id)
  scrollTo(group?.items[0]?.id ?? id)
}

function updateActive() {
  let current = activeId.value
  document.querySelectorAll<HTMLElement>('[data-faq-anchor]').forEach((el) => {
    if (el.getBoundingClientRect().top <= 140) current = el.id
  })
  activeId.value = current
}

onMounted(() => {
  updateActive()
  window.addEventListener('scroll', updateActive, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateActive)
})

// 結構化資料：FAQPage（只輸出當前頁面實際渲染的問答）＋ BreadcrumbList（首頁 > 常見問題）
const faqJsonLd = computed(() =>
  jsonLdGraph([
    {
      '@type': 'FAQPage',
      mainEntity: cmsGroups.value.flatMap(group => group.items).map(faq => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a.join('\n')
        }
      }))
    },
    breadcrumbSchema(siteUrl, [
      { label: '首頁', to: '/' },
      { label: '常見問題' }
    ])
  ])
)

useHead({
  title: '常見問題 | 旅遊360',
  script: [
    {
      type: 'application/ld+json',
      innerHTML: () => faqJsonLd.value
    }
  ]
})

useSeoMeta({
  description: '旅遊360 常見問題：報名及預訂流程、付款安排、出團通知、更改轉名與退款、颱風及黑雨安排、旅遊保險、證件要求，以及企業學校私人包團查詢。'
})
</script>

<style scoped>
.faq-kb {
  padding: 28px 0 64px;
}

/* 兩欄合併為同一張白色面板，中間以分隔線相連（知識庫文件版面） */
.faq-kb__layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 0;
  align-items: start;
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

/* ===== 左側側欄 ===== */
.kb-side {
  position: sticky;
  top: calc(var(--header-height) + 20px);
  padding: 20px 16px;
}

.kb-search__input {
  width: 100%;
}

.kb-nav {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: calc(100vh - var(--header-height) - 160px);
  overflow-y: auto;
}

.kb-nav__cat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 10px 10px;
  border-radius: var(--radius-sm);
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text);
  text-align: left;
  transition: var(--transition);
}

.kb-nav__cat:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.kb-nav__cat--active {
  color: var(--color-primary);
}

.kb-nav__chev {
  flex-shrink: 0;
  width: 1em;
  height: 1em;
  color: var(--color-text-muted);
}

.kb-nav__list {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 2px 0 6px;
}

.kb-nav__link {
  display: block;
  padding: 7px 10px 7px 20px;
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--color-text-light);
  transition: var(--transition);
}

.kb-nav__link:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.kb-nav__link--active {
  color: var(--color-primary);
  font-weight: 700;
}

/* ===== 右側文件 ===== */
.kb-doc {
  min-width: 0;
  border-left: 1px solid var(--color-border);
  padding: 36px 40px 44px;
}

.kb-crumb {
  font-size: 0.8125rem;
}

.kb-title {
  margin-top: 14px;
  font-size: 1.875rem;
  font-weight: 800;
  line-height: 1.35;
  color: var(--color-text);
}

.kb-lead {
  margin-top: 12px;
  font-size: 0.9375rem;
  line-height: 1.85;
  color: var(--color-text-light);
}

.kb-note {
  margin-top: 6px;
  font-size: 0.8125rem;
  line-height: 1.7;
  color: var(--color-text-muted);
}

/* In this article */
.kb-toc {
  margin-top: 22px;
  padding-top: 20px;
  border-top: 1px solid var(--color-border-light);
}

.kb-toc__label {
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--color-text);
}

.kb-toc__list {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-left: 20px;
  list-style: disc;
}

.kb-toc__list li::marker {
  color: var(--color-primary);
}

.kb-toc__list a {
  font-size: 0.875rem;
  line-height: 1.7;
  color: var(--color-primary);
}

.kb-toc__list a:hover {
  text-decoration: underline;
}

/* 分類區塊 */
.kb-section {
  margin-top: 28px;
  padding-top: 26px;
  border-top: 1px solid var(--color-border-light);
  scroll-margin-top: calc(var(--header-height) + 20px);
}

.kb-section__title {
  font-size: 1.3125rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--color-text);
}

.kb-item {
  margin-top: 22px;
  scroll-margin-top: calc(var(--header-height) + 20px);
}

.kb-item__q {
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.6;
  color: var(--color-text);
}

.kb-item__p {
  margin-top: 10px;
  font-size: 0.9375rem;
  line-height: 1.95;
  color: var(--color-text-light);
  text-align: justify;
}

.kb-item__ul {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kb-item__ul li {
  position: relative;
  padding-left: 18px;
  font-size: 0.9375rem;
  line-height: 1.85;
  color: var(--color-text-light);
}

.kb-item__ul li::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 12px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-primary);
}

.kb-empty {
  margin-top: 28px;
  font-size: 0.9375rem;
  color: var(--color-text-muted);
}

/* 桌機：內容寬度佔視口 75%，與頂部導航內容同寬對齊 */
@media (min-width: 1025px) {
  .faq-kb .container {
    width: 75%;
    max-width: none;
  }
}

@media (max-width: 1024px) {
  .faq-kb__layout {
    grid-template-columns: 1fr;
  }

  /* 單欄時分隔線由「左」改為「上」 */
  .kb-side {
    position: static;
    border-bottom: 1px solid var(--color-border);
  }

  .kb-doc {
    border-left: none;
  }

  .kb-nav {
    max-height: none;
  }
}

@media (max-width: 640px) {
  .faq-kb {
    padding: 16px 0 48px;
  }

  .faq-kb__layout {
    border-radius: var(--radius-md);
  }

  .kb-side {
    padding: 14px 12px;
  }

  .kb-doc {
    padding: 22px 18px 28px;
  }

  .kb-title {
    font-size: 1.5rem;
  }

  .kb-lead {
    font-size: 0.875rem;
  }

  .kb-section {
    margin-top: 22px;
    padding-top: 20px;
    scroll-margin-top: calc(var(--header-height-mobile) + 16px);
  }

  .kb-section__title {
    font-size: 1.125rem;
  }

  .kb-item {
    margin-top: 18px;
    scroll-margin-top: calc(var(--header-height-mobile) + 16px);
  }

  .kb-item__q {
    font-size: 1rem;
  }

  .kb-item__p,
  .kb-item__ul li {
    font-size: 0.875rem;
  }
}
</style>
