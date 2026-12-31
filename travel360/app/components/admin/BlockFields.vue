<script setup lang="ts">
/**
 * 首頁區塊的配置表單（依 block.type 顯示對應欄位）。
 * 由 HomePageBuilder 傳入單個 block 物件；本元件直接就地修改 block（含 block.config），
 * 變更由父層的 dirty 偵測統一收集後保存草稿。
 */
interface LinkRef {
  type: string
  target: string
}
interface HomeBlock {
  id: string
  type: string
  name: string
  title?: string
  subtitle?: string
  anchor?: string
  enabled: boolean
  device: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config: Record<string, any>
}
interface RefOption {
  id: string
  label: string
  sub?: string
}
interface Refs {
  destinations: RefOption[]
  guides: RefOption[]
  faqGroups: RefOption[]
}

const props = defineProps<{ block: HomeBlock; refs: Refs }>()

/** 除 Banner 與手機專屬區塊外，其餘區塊可設定標題/副標題/錨點 */
const showHeading = computed(
  () => !['banner', 'mobile-service-grid', 'mobile-promo'].includes(props.block.type)
)

const LINK_TYPES = [
  { value: 'custom', label: '自訂路徑' },
  { value: 'page', label: '頁面' },
  { value: 'category', label: '分類' },
  { value: 'destination', label: '目的地' },
  { value: 'guide', label: '攻略' },
  { value: 'tour', label: '旅行團' }
]

function csv(v: unknown): string {
  return Array.isArray(v) ? v.join('，') : ''
}
function parseCsv(e: Event): string[] {
  return (e.target as HTMLInputElement).value
    .split(/[,，\s]+/)
    .map(s => s.trim())
    .filter(Boolean)
}
function toggle(list: string[], id: string) {
  const i = list.indexOf(id)
  if (i >= 0) list.splice(i, 1)
  else list.push(id)
}
function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

// why-us：左右兩欄
function col(side: 'left' | 'right') {
  const columns = props.block.config.columns
  if (!Array.isArray(columns)) return { side, items: [] as Record<string, unknown>[] }
  let found = columns.find((c: Record<string, unknown>) => c.side === side)
  if (!found) {
    found = { side, items: [] }
    columns.push(found)
  }
  if (!Array.isArray(found.items)) found.items = []
  return found as { side: string; items: Record<string, unknown>[] }
}
</script>

<template>
  <div class="bf">
    <!-- 標題 / 副標題 / 錨點 -->
    <div v-if="showHeading" class="cms-row">
      <label class="cms-col">
        <span class="cms-label">標題</span>
        <input v-model="block.title" class="cms-input" type="text" maxlength="60" placeholder="區塊標題" />
      </label>
      <label class="cms-col">
        <span class="cms-label">副標題<span class="cms-optional">選填</span></span>
        <input v-model="block.subtitle" class="cms-input" type="text" maxlength="120" placeholder="顯示在標題下方" />
      </label>
      <label class="cms-col cms-col--sm">
        <span class="cms-label">錨點<span class="cms-optional">選填</span></span>
        <input v-model="block.anchor" class="cms-input" type="text" maxlength="40" placeholder="如 guangdong" />
      </label>
    </div>

    <!-- Banner -->
    <div v-if="block.type === 'banner'" class="cms-hint">
      輪播內容請切換到頂部「Banner 管理」（位置：首頁 PC、首頁手機）。此處只控制區塊是否顯示與裝置。
    </div>

    <!-- 旅行團列表 -->
    <template v-else-if="block.type === 'tour-list'">
      <div class="cms-group">
        <div class="cms-row">
          <label class="cms-col cms-col--md">
            <span class="cms-label">取數方式</span>
            <select v-model="block.config.mode" class="cms-select">
              <option value="auto">自動（依分類 / 標籤）</option>
              <option value="manual">手動（指定團號）</option>
            </select>
          </label>
          <label class="cms-col cms-col--sm">
            <span class="cms-label">顯示數量</span>
            <span class="cms-input-wrap">
              <input
                v-model.number="block.config.limit"
                class="cms-input"
                type="number"
                :min="block.config.mode === 'manual' ? Math.max(1, (block.config.tourIds || []).length) : 1"
                max="24"
              />
              <span class="cms-input-unit">條</span>
            </span>
          </label>
        </div>
        <template v-if="block.config.mode === 'auto'">
          <div class="cms-row">
            <label class="cms-col cms-col--sm">
              <span class="cms-label">分類 key</span>
              <input v-model="block.config.category" class="cms-input" type="text" placeholder="如 guangdong" />
            </label>
            <label class="cms-col">
              <span class="cms-label">標籤</span>
              <input :value="csv(block.config.tags)" class="cms-input" type="text" placeholder="多個以逗號分隔，如 溫泉，賞花" @input="block.config.tags = parseCsv($event)" />
            </label>
            <label class="cms-col">
              <span class="cms-label">城市</span>
              <input :value="csv(block.config.cities)" class="cms-input" type="text" placeholder="多個以逗號分隔，如 河源，惠州" @input="block.config.cities = parseCsv($event)" />
            </label>
            <label class="cms-col cms-col--sm">
              <span class="cms-label">預設城市 Tab</span>
              <input v-model="block.config.defaultTag" class="cms-input" type="text" placeholder="如 河源" />
            </label>
          </div>
        </template>
        <div v-else class="cms-field">
          <div class="sub-head">
            <span class="cms-label">手動團號（每行一個，順序即顯示順序）</span>
            <button class="cms-btn cms-btn--sm" type="button" @click="block.config.mode = 'auto'">
              恢復自動排序
            </button>
          </div>
          <textarea
            class="cms-textarea"
            :value="csv(block.config.tourIds).replace(/，/g, '\n')"
            placeholder="CR-GLG04"
            @input="block.config.tourIds = ($event.target as HTMLTextAreaElement).value.split(/\s+/).map(s => s.trim()).filter(Boolean)"
          />
          <span class="cms-hint">
            發佈時會校驗團號是否存在、已上架且未下架；顯示數量不得小於團號數量。
            恢復自動排序後，上方清單會保留但不再生效。
          </span>
        </div>
      </div>

      <div class="cms-group">
        <p class="cms-group-title">更多按鈕</p>
        <div class="cms-row">
          <label class="cms-col cms-col--md">
            <span class="cms-label">按鈕文案</span>
            <input v-model="block.config.moreText" class="cms-input" type="text" maxlength="20" />
          </label>
          <label class="cms-col cms-col--md">
            <span class="cms-label">連結類型</span>
            <select v-model="block.config.moreLink.type" class="cms-select">
              <option v-for="t in LINK_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
            </select>
          </label>
          <label class="cms-col">
            <span class="cms-label">連結目標</span>
            <input v-model="block.config.moreLink.target" class="cms-input" type="text" placeholder="如 guangdong" />
          </label>
        </div>
      </div>
    </template>

    <!-- 熱門目的地 -->
    <template v-else-if="block.type === 'destinations'">
      <div class="cms-group">
        <div class="cms-row">
          <label class="cms-col cms-col--sm">
            <span class="cms-label">顯示數量</span>
            <span class="cms-input-wrap">
              <input v-model.number="block.config.limit" class="cms-input" type="number" min="1" max="6" />
              <span class="cms-input-unit">個</span>
            </span>
            <span class="cms-hint">PC 為 3×2 網格、行動端為橫向滑動，最多 6 個。</span>
          </label>
        </div>
        <div class="cms-field">
          <span class="cms-label">指定目的地（不選則自動取已發佈專題）</span>
          <div v-if="!refs.destinations.length" class="cms-hint">目前沒有已發佈的目的地專題。</div>
          <div v-else class="pick-list">
            <label v-for="opt in refs.destinations" :key="opt.id" class="cms-checkbox pick-item">
              <input
                type="checkbox"
                :checked="block.config.destinationIds.includes(opt.id)"
                @change="toggle(block.config.destinationIds, opt.id)"
              />
              {{ opt.label }}
            </label>
          </div>
        </div>
      </div>
    </template>

    <!-- 旅遊攻略 -->
    <template v-else-if="block.type === 'guides'">
      <div class="cms-group">
        <div class="cms-row">
          <label class="cms-col cms-col--md">
            <span class="cms-label">取數方式</span>
            <select v-model="block.config.mode" class="cms-select">
              <option value="latest">最新攻略</option>
              <option value="manual">手動指定</option>
            </select>
          </label>
          <label class="cms-col cms-col--sm">
            <span class="cms-label">顯示數量</span>
            <span class="cms-input-wrap">
              <input v-model.number="block.config.limit" class="cms-input" type="number" min="1" max="12" />
              <span class="cms-input-unit">篇</span>
            </span>
          </label>
        </div>
        <div v-if="block.config.mode === 'manual'" class="cms-field">
          <span class="cms-label">指定攻略</span>
          <div v-if="!refs.guides.length" class="cms-hint">目前沒有已發佈的攻略。</div>
          <div v-else class="pick-list">
            <label v-for="opt in refs.guides" :key="opt.id" class="cms-checkbox pick-item">
              <input
                type="checkbox"
                :checked="block.config.guideIds.includes(opt.id)"
                @change="toggle(block.config.guideIds, opt.id)"
              />
              {{ opt.label }}
            </label>
          </div>
        </div>
      </div>
    </template>

    <!-- 為什麼選擇我們 -->
    <template v-else-if="block.type === 'why-us'">
      <label class="cms-field">
        <span class="cms-label">配圖路徑 / 素材 URL</span>
        <input v-model="block.config.image" class="cms-input" type="text" placeholder="/images/about-why.webp" />
      </label>
      <div v-for="side in (['left', 'right'] as const)" :key="side" class="cms-field">
        <div class="sub-head">
          <span class="cms-label">{{ side === 'left' ? '左欄要點' : '右欄要點' }}</span>
          <button class="cms-btn cms-btn--sm" @click="col(side).items.push({ icon: '', title: '', text: '' })">＋ 新增</button>
        </div>
        <div v-for="(item, i) in col(side).items" :key="i" class="item-row">
          <input v-model="item.icon" class="cms-input it-icon" type="text" placeholder="圖標 lucide:shield-check" />
          <input v-model="item.title" class="cms-input it-title" type="text" placeholder="標題" />
          <input v-model="item.text" class="cms-input it-text" type="text" placeholder="說明" />
          <button class="cms-btn cms-btn--sm cms-btn--danger" @click="col(side).items.splice(i, 1)">刪除</button>
        </div>
      </div>
    </template>

    <!-- 用戶評價 -->
    <template v-else-if="block.type === 'reviews'">
      <div class="sub-head">
        <span class="cms-label">評價列表（無授權評價時請整體停用此區塊）</span>
        <button class="cms-btn cms-btn--sm" @click="block.config.items.push({ score: 5, name: '', avatar: null, date: '', text: '' })">＋ 新增評價</button>
      </div>
      <div v-for="(item, i) in block.config.items" :key="i" class="item-block">
        <div class="item-row">
          <input v-model.number="item.score" class="cms-input it-score" type="number" min="1" max="5" placeholder="星" />
          <input v-model="item.name" class="cms-input it-name" type="text" placeholder="評價人（如 陳小姐）" />
          <input v-model="item.date" class="cms-input it-date" type="date" />
          <button class="cms-btn cms-btn--sm cms-btn--danger" @click="block.config.items.splice(i, 1)">刪除</button>
        </div>
        <textarea v-model="item.text" class="cms-textarea" placeholder="評價內容" />
      </div>
    </template>

    <!-- 常見問題 -->
    <template v-else-if="block.type === 'faq'">
      <div class="cms-group">
        <div class="cms-field">
          <span class="cms-label">FAQ 分組（可多選，依勾選順序顯示）</span>
          <div v-if="!refs.faqGroups.length" class="cms-hint">目前沒有已發佈的 FAQ 分組。</div>
          <div v-else class="pick-list">
            <label v-for="opt in refs.faqGroups" :key="opt.id" class="cms-checkbox pick-item">
              <input
                type="checkbox"
                :checked="block.config.groupIds.includes(opt.id)"
                @change="toggle(block.config.groupIds, opt.id)"
              />
              {{ opt.label }}
            </label>
          </div>
          <span class="cms-hint">只列出已發佈的 FAQ 分組。</span>
        </div>
        <div class="cms-row">
          <label class="cms-col cms-col--sm">
            <span class="cms-label">顯示數量</span>
            <span class="cms-input-wrap">
              <input v-model.number="block.config.limit" class="cms-input" type="number" min="1" max="60" />
              <span class="cms-input-unit">條</span>
            </span>
            <span class="cms-hint">所選分組合計最多顯示的問題數。</span>
          </label>
        </div>
      </div>
      <div class="cms-group">
        <p class="cms-group-title">更多按鈕</p>
        <div class="cms-row">
          <label class="cms-col cms-col--md">
            <span class="cms-label">連結類型</span>
            <select v-model="block.config.moreLink.type" class="cms-select">
              <option v-for="t in LINK_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
            </select>
          </label>
          <label class="cms-col">
            <span class="cms-label">連結目標</span>
            <input v-model="block.config.moreLink.target" class="cms-input" type="text" placeholder="如 faq" />
          </label>
        </div>
      </div>
    </template>

    <!-- 手機服務宮格 -->
    <template v-else-if="block.type === 'mobile-service-grid'">
      <div class="sub-head">
        <span class="cms-label">宮格項（僅手機端顯示）</span>
        <button class="cms-btn cms-btn--sm" @click="block.config.items.push({ id: newId('svc'), label: '', icon: '', to: '', bg: '', color: '' })">＋ 新增</button>
      </div>
      <div v-for="(item, i) in block.config.items" :key="item.id || i" class="item-row">
        <input v-model="item.label" class="cms-input it-title" type="text" placeholder="名稱" />
        <input v-model="item.icon" class="cms-input it-icon" type="text" placeholder="i-lucide-*" />
        <input v-model="item.to" class="cms-input it-text" type="text" placeholder="連結（如 /category）" />
        <input v-model="item.bg" class="cms-input it-bg" type="text" placeholder="底色 #eefaf2" />
        <input v-model="item.color" class="cms-input it-bg" type="text" placeholder="圖示色 #16a34a" />
        <button class="cms-btn cms-btn--sm cms-btn--danger" @click="block.config.items.splice(i, 1)">刪除</button>
      </div>
    </template>

    <!-- 手機推廣位 -->
    <template v-else-if="block.type === 'mobile-promo'">
      <div class="sub-head">
        <span class="cms-label">推廣項（僅手機端顯示）</span>
        <button class="cms-btn cms-btn--sm" @click="block.config.items.push({ tourId: '', title: '', imageUrl: '' })">＋ 新增</button>
      </div>
      <div v-for="(item, i) in block.config.items" :key="i" class="item-row">
        <input v-model="item.tourId" class="cms-input it-title" type="text" placeholder="團號（如 ARB005）" />
        <input v-model="item.title" class="cms-input it-text" type="text" placeholder="標題" />
        <input v-model="item.imageUrl" class="cms-input it-text" type="text" placeholder="圖片路徑 / 素材 URL" />
        <button class="cms-btn cms-btn--sm cms-btn--danger" @click="block.config.items.splice(i, 1)">刪除</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.bf {
  padding-top: 14px;
}
.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}
.sub-head .cms-label {
  margin: 0;
}
.pick-list {
  max-height: 168px;
  overflow-y: auto;
  padding: 10px 12px;
  background: #f5f7fa;
  border-radius: var(--cms-radius-sm);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.pick-item {
  font-size: 13px;
}
.item-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.item-block {
  padding: 12px;
  margin-bottom: 12px;
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius-sm);
}
.it-icon {
  width: 170px;
}
.it-title {
  width: 150px;
}
.it-text {
  flex: 1;
  min-width: 160px;
}
.it-bg {
  width: 130px;
}
.it-score {
  width: 70px;
}
.it-name {
  width: 160px;
}
.it-date {
  width: 150px;
}
</style>
