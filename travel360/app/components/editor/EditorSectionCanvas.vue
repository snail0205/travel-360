<script setup lang="ts">
/**
 * 編輯器畫布（iframe 內）：把「已解析區塊」渲染成可選中、可拖曳的真實頁面。
 *
 * 只負責畫布互動，不持有真相：
 *   - 收到的 blocks 由後台父頁面解析後推來；本元件保留一份本地響應式副本，
 *     拖曳排序後先同步本地順序（避免 Vue 狀態落後於 DOM 把順序彈回去），再向父頁面回報意圖。
 *   - 選中、高亮由 useEditorCanvasHost 以 data-cms-selected 屬性驅動。
 *   - SortableJS 僅在客戶端動態載入；手柄、覆蓋層都畫在 iframe 文件內，
 *     以適配父頁面對 iframe 的 transform: scale() 縮放（座標不會跑位）。
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type Sortable from 'sortablejs'
import { sectionTypeLabel, type ResolvedSection } from '~~/shared/cms/sections'

const props = defineProps<{ blocks: ResolvedSection[] }>()

const emit = defineEmits<{
  'reorder-sections': [ids: string[]]
  'reorder-tour-items': [sectionId: string, codes: string[]]
  'delete-section': [sectionId: string]
}>()

/** 本地響應式副本：拖曳後先在此重排，避免 Vue 狀態與 DOM 不一致 */
const localBlocks = ref<ResolvedSection[]>([...props.blocks])

watch(
  () => props.blocks,
  (value) => {
    localBlocks.value = [...value]
  }
)

const listEl = ref<HTMLElement | null>(null)
let SortableCtor: typeof Sortable | null = null
let sectionSortable: Sortable | null = null
let itemSortables: Sortable[] = []
let disposed = false

async function loadSortable(): Promise<typeof Sortable> {
  if (!SortableCtor) {
    const mod = await import('sortablejs')
    SortableCtor = mod.default
  }
  return SortableCtor
}

function destroySortables() {
  sectionSortable?.destroy()
  sectionSortable = null
  itemSortables.forEach(instance => instance.destroy())
  itemSortables = []
}

/** 畫布上可見的區塊根元素（PC 預覽時僅手機區塊被 CSS 隱藏，不參與排序） */
function visibleSectionEls(): HTMLElement[] {
  const container = listEl.value
  if (!container) return []
  return Array.from(container.children).filter(
    (el): el is HTMLElement =>
      el instanceof HTMLElement && getComputedStyle(el).display !== 'none'
  )
}

async function setupSortables() {
  destroySortables()
  if (disposed || !listEl.value) return
  const Ctor = await loadSortable()
  if (disposed || !listEl.value) return

  const list = listEl.value
  sectionSortable = Ctor.create(list, {
    animation: 160,
    handle: '[data-cms-section-handle]',
    draggable: '.cms-ed-section',
    ghostClass: 'is-ghost',
    chosenClass: 'is-chosen',
    onEnd: () => onSectionDragEnd()
  })

  // 產品列表區塊：卡片在同一個 grid 內拖曳排序
  list.querySelectorAll<HTMLElement>('.cms-ed-section').forEach((wrapper) => {
    const grid = wrapper.querySelector<HTMLElement>('.tour-section__grid')
    const sectionId = wrapper.getAttribute('data-cms-section-id') || ''
    if (!grid || !sectionId) return
    itemSortables.push(
      Ctor.create(grid, {
        animation: 160,
        handle: '[data-cms-item-handle]',
        draggable: '[data-cms-item-id]',
        ghostClass: 'is-ghost',
        chosenClass: 'is-chosen',
        onEnd: () => onItemDragEnd(grid, sectionId)
      })
    )
  })
}

function applySectionOrder(ids: string[]) {
  const list = localBlocks.value
  const byId = new Map(list.map(block => [block.id, block]))
  const ordered = ids.map(id => byId.get(id)).filter((b): b is ResolvedSection => !!b)
  const rest = list.filter(block => !ids.includes(block.id))
  localBlocks.value = [...ordered, ...rest]
}

function onSectionDragEnd() {
  const ids = visibleSectionEls()
    .map(el => el.getAttribute('data-cms-section-id') || '')
    .filter(Boolean)
  if (ids.length) {
    // 先把本地順序對齊 DOM，再回報父頁面更新文檔（純排序不請求伺服器）
    applySectionOrder(ids)
    emit('reorder-sections', ids)
  }
  void nextTick(() => setupSortables())
}

function onItemDragEnd(grid: HTMLElement, sectionId: string) {
  const codes = Array.from(grid.querySelectorAll<HTMLElement>('[data-cms-item-id]'))
    .map(el => el.getAttribute('data-cms-item-id') || '')
    .filter(Boolean)
  if (!codes.length) return

  // 本地同步：更新該區塊解析資料的 tours 順序
  const block = localBlocks.value.find(b => b.id === sectionId)
  if (block) {
    const data = block.data as { tours?: { tourCode: string }[] }
    if (Array.isArray(data.tours)) {
      const byCode = new Map(data.tours.map(t => [t.tourCode, t]))
      const ordered = codes.map(code => byCode.get(code)).filter((t): t is { tourCode: string } => !!t)
      const rest = data.tours.filter(t => !codes.includes(t.tourCode))
      block.data = { ...block.data, tours: [...ordered, ...rest] }
    }
  }

  emit('reorder-tour-items', sectionId, codes)
}

// ---------------------------------------------------------------------------
// 滑鼠拖曳橫向捲動（手機預覽沒有觸控事件，滑鼠按住拖曳才能左右滑動卡片列表）
// ---------------------------------------------------------------------------

/** 超過此位移才視為拖曳，避免把單純點擊誤判成拖曳 */
const PAN_SLOP = 4

/** 剛完成拖曳時吞掉緊接而來的 click，避免拖曳結束又選中底下的元素 */
let swallowNextClick = false

function onWindowClickCapture(event: MouseEvent) {
  if (!swallowNextClick) return
  swallowNextClick = false
  event.preventDefault()
  event.stopPropagation()
}

/** 由被拖曳的元素往上找最近的可橫向捲動容器（卡片列表在手機預覽下即為此類容器） */
function horizontalScrollerOf(from: Element): HTMLElement | null {
  let el: Element | null = from
  while (el && el !== listEl.value) {
    if (el instanceof HTMLElement && el.scrollWidth - el.clientWidth > 1) {
      const overflowX = getComputedStyle(el).overflowX
      if (overflowX === 'auto' || overflowX === 'scroll') return el
    }
    el = el.parentElement
  }
  return null
}

function onCanvasMouseDown(event: MouseEvent) {
  if (event.button !== 0) return
  const target = event.target
  if (!(target instanceof Element)) return
  // 拖曳手柄、輪播控制等既有互動元素不接管
  if (target.closest('[data-cms-section-handle], [data-cms-item-handle], [data-cms-allow-click]')) return

  const found = horizontalScrollerOf(target)
  if (!found) return
  // 明確型別：閉包內不會保留上面的 null 收窄
  const scroller: HTMLElement = found

  const startX = event.clientX
  const startY = event.clientY
  const startScrollLeft = scroller.scrollLeft
  let panning = false

  // 阻止圖片原生拖曳與文字選取，否則滑鼠拖曳會被瀏覽器搶走
  event.preventDefault()

  function onMove(moveEvent: MouseEvent) {
    if (moveEvent.buttons === 0) return finish()
    const dx = moveEvent.clientX - startX
    const dy = moveEvent.clientY - startY
    if (!panning) {
      if (Math.abs(dx) < PAN_SLOP && Math.abs(dy) < PAN_SLOP) return
      // 以縱向為主：交還給頁面捲動
      if (Math.abs(dy) > Math.abs(dx)) return finish()
      panning = true
      scroller.classList.add('is-panning')
    }
    scroller.scrollLeft = startScrollLeft - dx
  }

  function finish() {
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', finish)
    if (!panning) return
    scroller.classList.remove('is-panning')
    swallowNextClick = true
    // 保險：拖曳結束若沒觸發 click（指標離開 iframe），下一輪不要誤吞
    setTimeout(() => {
      swallowNextClick = false
    }, 0)
  }

  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', finish)
}

// ---------------------------------------------------------------------------
// 拖曳手柄右鍵選單（畫布內自繪，position:fixed 不隨 iframe 縮放跑位）
// ---------------------------------------------------------------------------

/** 右鍵選單狀態：記錄目標區塊與點擊座標 */
const menu = ref<{ sectionId: string; x: number; y: number } | null>(null)

const MENU_WIDTH = 160
const MENU_HEIGHT = 44
const MENU_MARGIN = 8

function openMenu(event: MouseEvent, sectionId: string) {
  if (!sectionId) return
  event.preventDefault()
  event.stopPropagation()
  // 貼近視窗邊緣時往內收，避免選單被裁掉
  const x = Math.max(MENU_MARGIN, Math.min(event.clientX, window.innerWidth - MENU_WIDTH - MENU_MARGIN))
  const y = Math.max(MENU_MARGIN, Math.min(event.clientY, window.innerHeight - MENU_HEIGHT - MENU_MARGIN))
  menu.value = { sectionId, x, y }
}

function closeMenu() {
  menu.value = null
}

/** 選單僅回報刪除意圖；由父頁面（文檔持有者）執行刪除 */
function requestDelete() {
  const current = menu.value
  if (!current) return
  closeMenu()
  emit('delete-section', current.sectionId)
}

/** 點在選單外、捲動、按 Esc 時關閉 */
function onWindowPointerDown(event: MouseEvent) {
  if (!menu.value) return
  const target = event.target
  if (target instanceof Element && target.closest('.cms-ed-menu')) return
  closeMenu()
}

function onWindowKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMenu()
}

watch(
  () => props.blocks,
  () => {
    void nextTick(() => setupSortables())
  },
  { flush: 'post' }
)

onMounted(() => {
  void setupSortables()
  // 捕獲階段註冊：早於 useEditorCanvasHost 的 document 點擊攔截，確保選單可正常關閉
  window.addEventListener('pointerdown', onWindowPointerDown, true)
  // window 捕獲早於 document 捕獲：拖曳結束的 click 會在畫布選中邏輯之前被吞掉
  window.addEventListener('click', onWindowClickCapture, true)
  window.addEventListener('scroll', closeMenu, true)
  window.addEventListener('keydown', onWindowKeydown)
})

onBeforeUnmount(() => {
  disposed = true
  destroySortables()
  window.removeEventListener('pointerdown', onWindowPointerDown, true)
  window.removeEventListener('click', onWindowClickCapture, true)
  window.removeEventListener('scroll', closeMenu, true)
  window.removeEventListener('keydown', onWindowKeydown)
})
</script>

<template>
  <div ref="listEl" class="cms-ed-list" @mousedown="onCanvasMouseDown">
    <div
      v-for="block in localBlocks"
      :key="block.id"
      class="cms-ed-section"
      :class="{ 'mobile-only': block.device === 'h5' }"
      :data-cms-section-id="block.id"
      :data-cms-section-type="block.type"
    >
      <span class="cms-ed-badge">{{ block.name || sectionTypeLabel(block.type) }}</span>
      <span
        class="cms-ed-handle"
        data-cms-section-handle
        title="拖曳排序區塊（右鍵顯示選單）"
        aria-hidden="true"
        @contextmenu="openMenu($event, block.id)"
      >⠿</span>
      <CmsSections :blocks="[block]" editable />
    </div>

    <!-- 手柄右鍵選單：data-cms-allow-click 讓畫布的點擊攔截放行 -->
    <Teleport to="body">
      <div
        v-if="menu"
        class="cms-ed-menu"
        data-cms-allow-click
        :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
        role="menu"
        @contextmenu.prevent
      >
        <button class="cms-ed-menu-item is-danger" type="button" role="menuitem" @click="requestDelete">
          <UIcon name="i-lucide-trash-2" />
          <span>刪除區塊</span>
        </button>
      </div>
    </Teleport>
  </div>
</template>

<!-- 畫布樣式：全部以 cms-ed- / data-cms-* 前綴限定，不會命中前台正常頁面 -->
<style>
.cms-ed-section {
  position: relative;
  scroll-margin-top: calc(var(--header-height) + 12px);
  cursor: default;
}

/* 選中 / 懸停外框（覆蓋層不影響佈局與點擊） */
.cms-ed-section::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 2px solid transparent;
  pointer-events: none;
  z-index: 5;
  transition: border-color 0.15s ease;
}
.cms-ed-section:hover::after {
  border-color: rgba(14, 122, 74, 0.35);
}
.cms-ed-section[data-cms-selected]::after {
  border-color: #0e7a4a;
}

/* 區塊名稱標籤與拖曳手柄：懸停 / 選中時顯示 */
.cms-ed-badge,
.cms-ed-handle {
  position: absolute;
  top: 8px;
  z-index: 8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 26px;
  font-family: 'Noto Sans TC', system-ui, -apple-system, 'Microsoft JhengHei', sans-serif;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  color: #fff;
  white-space: nowrap;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.22);
  opacity: 0;
  transition: opacity 0.18s ease;
}
.cms-ed-badge {
  left: 8px;
  max-width: 260px;
  padding: 0 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  background: rgba(14, 122, 74, 0.92);
  /* 標籤僅供辨識，不攔截點擊（否則會蓋住區塊左上角的內容） */
  pointer-events: none;
}
.cms-ed-handle {
  right: 8px;
  width: 26px;
  font-size: 16px;
  background: rgba(15, 23, 42, 0.72);
  cursor: grab;
  user-select: none;
}
.cms-ed-handle:active {
  cursor: grabbing;
}
.cms-ed-section:hover .cms-ed-badge,
.cms-ed-section:hover .cms-ed-handle,
.cms-ed-section[data-cms-selected] .cms-ed-badge,
.cms-ed-section[data-cms-selected] .cms-ed-handle {
  opacity: 1;
}

/* 拖曳中：占位半透明 */
.cms-ed-section.is-ghost {
  opacity: 0.4;
}
[data-cms-item-id].is-ghost {
  opacity: 0.35;
}

/*
 * 滑鼠拖曳橫向捲動中：暫時停用 scroll-snap，
 * 否則每次改寫 scrollLeft 都會被強制吸附回卡片，拖曳會一頓一頓。
 */
.cms-ed-list .is-panning {
  scroll-snap-type: none;
  cursor: grabbing;
  user-select: none;
}

/* 產品卡片選中 / Banner 幻燈片選中 */
[data-cms-item-id][data-cms-selected] {
  outline: 3px solid #0e7a4a;
  outline-offset: 2px;
  border-radius: var(--radius-md, 10px);
}
[data-cms-banner-id][data-cms-selected] {
  outline: 3px solid #0e7a4a;
  outline-offset: -3px;
}

/*
 * 輪播：非當前幻燈片以絕對定位（inset:0、opacity:0）疊在當前幻燈片之上，
 * 會攔截點擊導致選中錯的 Banner 或誤選區塊。此規則只在畫布內生效（.cms-ed-section 限定），
 * 讓點擊穿透到當前幻燈片的圖片，正確選中對應 Banner；公開前台維持原行為。
 */
.cms-ed-section .slide:not(.active) {
  pointer-events: none;
}

/* 手柄右鍵選單（Teleport 到 body，座標為 iframe 視窗座標） */
.cms-ed-menu {
  position: fixed;
  z-index: 2147483000;
  min-width: 148px;
  padding: 4px;
  font-family: 'Noto Sans TC', system-ui, -apple-system, 'Microsoft JhengHei', sans-serif;
  background: #fff;
  border: 1px solid rgba(15, 23, 42, 0.1);
  border-radius: 8px;
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.18);
}
.cms-ed-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  color: #0f172a;
  text-align: left;
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}
.cms-ed-menu-item:hover {
  background: rgba(15, 23, 42, 0.06);
}
.cms-ed-menu-item.is-danger {
  color: #dc2626;
}
.cms-ed-menu-item.is-danger:hover {
  background: #fef2f2;
}
.cms-ed-menu-item > .iconify {
  flex-shrink: 0;
  font-size: 15px;
}
</style>
