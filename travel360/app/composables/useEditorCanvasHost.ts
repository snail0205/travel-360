/**
 * 「真實頁面預覽畫布」的 iframe 端（被嵌入的前台頁面）：
 * 與後台父頁面用 postMessage 通訊，只回傳使用者意圖（選中 / 拖曳排序），
 * 收到的區塊資料由父頁面（編輯器文檔）解析後推來，本端不持有真相。
 *
 * 啟用條件：?preview=1（服務端已校驗管理員）且處於 iframe 內（window.parent !== window）。
 * 正常訪客（非預覽 / 非嵌入）完全不啟用，不掛任何監聽。
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CANVAS_MESSAGE, parseCanvasMessage, type EditorSelection } from '~~/shared/cms/editor-canvas'
import type { ResolvedSection } from '~~/shared/cms/sections'

export interface UseEditorCanvasHostOptions {
  /** 是否為預覽模式（route.query.preview === '1'） */
  preview: boolean
}

function esc(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(value)
  return value.replace(/["\\]/g, '\\$&')
}

export function useEditorCanvasHost(options: UseEditorCanvasHostOptions) {
  /** 是否處於編輯器畫布（iframe 內嵌 + 預覽） */
  const embedded = ref(false)
  /** 父頁面推來的已解析區塊（即時預覽資料） */
  const blocks = ref<ResolvedSection[]>([])
  /** 是否已收到過 cms:render（區分「尚未推送」與「推送了空清單」） */
  const hasBlocks = ref(false)
  /** 目前選中（與父頁面同步） */
  const selection = ref<EditorSelection>({ kind: 'page' })

  function post(message: unknown) {
    if (!import.meta.client) return
    if (window.parent === window) return
    // 訊息只承載純資料：先轉成普通 JSON 再傳，避免 Vue 響應式 Proxy 造成 DataCloneError
    window.parent.postMessage(JSON.parse(JSON.stringify(message)), window.location.origin)
  }

  function findSection(sectionId: string): HTMLElement | null {
    return document.querySelector<HTMLElement>(`[data-cms-section-id="${esc(sectionId)}"]`)
  }

  /** 把選中狀態畫在 DOM 上（data-cms-selected 屬性，樣式見 EditorSectionCanvas） */
  function applyHighlight() {
    if (!import.meta.client) return
    document
      .querySelectorAll('[data-cms-selected]')
      .forEach(el => el.removeAttribute('data-cms-selected'))

    const sel = selection.value
    if (sel.kind === 'section') {
      findSection(sel.sectionId)?.setAttribute('data-cms-selected', '')
    } else if (sel.kind === 'tour-item') {
      findSection(sel.sectionId)
        ?.querySelector(`[data-cms-item-id="${esc(sel.itemId)}"]`)
        ?.setAttribute('data-cms-selected', '')
    } else if (sel.kind === 'banner') {
      document
        .querySelector(`[data-cms-banner-id="${esc(sel.bannerId)}"]`)
        ?.setAttribute('data-cms-selected', '')
    }
  }

  function scrollToSection(sectionId: string) {
    void nextTick(() => {
      findSection(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  /** 由被點擊的元素推導選中模型（優先最內層：Banner 幻燈片 → 產品卡 → 區塊 → 頁面） */
  function selectionFromTarget(target: Element): EditorSelection {
    const sectionEl = target.closest('[data-cms-section-id]')
    const sectionId = sectionEl?.getAttribute('data-cms-section-id') || ''

    const bannerEl = target.closest('[data-cms-banner-id]')
    if (bannerEl) {
      const bannerId = bannerEl.getAttribute('data-cms-banner-id') || ''
      if (bannerId) {
        return sectionId ? { kind: 'banner', bannerId, sectionId } : { kind: 'banner', bannerId }
      }
    }

    const itemEl = target.closest('[data-cms-item-id]')
    if (itemEl && sectionId) {
      const itemId = itemEl.getAttribute('data-cms-item-id') || ''
      if (itemId) return { kind: 'tour-item', sectionId, itemId }
    }

    if (sectionId) return { kind: 'section', sectionId }
    return { kind: 'page' }
  }

  /**
   * 畫布模式攔截所有點擊：阻止連結跳轉與任何前台追蹤事件（捕獲階段 stopPropagation），
   * 只把「選中了誰」回傳父頁面。拖曳手柄與輪播控制（data-cms-allow-click）則放行。
   */
  function onDocumentClick(event: MouseEvent) {
    const target = event.target
    if (!(target instanceof Element)) return
    if (target.closest('[data-cms-section-handle], [data-cms-item-handle], [data-cms-allow-click]')) return

    event.preventDefault()
    event.stopPropagation()

    const next = selectionFromTarget(target)
    selection.value = next
    post({ type: CANVAS_MESSAGE.select, selection: next })
  }

  function onMessage(event: MessageEvent) {
    if (event.origin !== window.location.origin) return
    if (event.source !== window.parent) return

    const message = parseCanvasMessage(event.data)
    if (!message) return

    switch (message.type) {
      case CANVAS_MESSAGE.render:
        blocks.value = message.blocks
        hasBlocks.value = true
        void nextTick(applyHighlight)
        break
      case CANVAS_MESSAGE.selection:
        selection.value = message.selection
        break
      case CANVAS_MESSAGE.scrollTo:
        scrollToSection(message.sectionId)
        break
    }
  }

  watch(selection, () => void nextTick(applyHighlight))
  watch(blocks, () => void nextTick(applyHighlight))

  onMounted(() => {
    if (!options.preview) return
    if (window.parent === window) return
    embedded.value = true
    window.addEventListener('message', onMessage)
    document.addEventListener('click', onDocumentClick, true)
    post({ type: CANVAS_MESSAGE.ready })
  })

  onBeforeUnmount(() => {
    window.removeEventListener('message', onMessage)
    document.removeEventListener('click', onDocumentClick, true)
  })

  /** 區塊拖曳排序完成（新順序為畫布上可見區塊的 id） */
  function reorderSections(ids: string[]) {
    post({ type: CANVAS_MESSAGE.reorderSections, ids })
  }

  /** 產品卡拖曳排序完成（新順序為該區塊可見卡片的團號） */
  function reorderTourItems(sectionId: string, codes: string[]) {
    post({ type: CANVAS_MESSAGE.reorderTourItems, sectionId, codes })
  }

  /** 使用者要求刪除區塊（清單交由父頁面處理，畫布不自行改文檔） */
  function deleteSection(sectionId: string) {
    post({ type: CANVAS_MESSAGE.deleteSection, sectionId })
  }

  return {
    embedded,
    blocks,
    hasBlocks,
    selection,
    reorderSections,
    reorderTourItems,
    deleteSection
  }
}
