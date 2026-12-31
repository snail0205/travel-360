/**
 * 「真實頁面預覽畫布」的父頁面端（後台編輯器）：
 * 與中間 iframe 內的預覽頁面用 postMessage 通訊。
 *
 * 安全：只接受同源（event.origin === location.origin）且來源視窗等於本 iframe 的訊息，
 * 並以 parseCanvasMessage 收斂型別；不執行、不渲染任何來自畫布的 HTML。
 */
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import {
  CANVAS_MESSAGE,
  parseCanvasMessage,
  type CanvasParentMessage,
  type EditorSelection
} from '~~/shared/cms/editor-canvas'

export interface EditorCanvasHandlers {
  /** 畫布已就緒（可推送 cms:render） */
  onReady?: () => void
  /** 使用者在畫布點選了某個元素 */
  onSelect?: (selection: EditorSelection) => void
  /** 可見區塊被拖曳排序（新順序的區塊 id） */
  onReorderSections?: (ids: string[]) => void
  /** 產品卡片被拖曳排序（新順序的團號） */
  onReorderTourItems?: (sectionId: string, codes: string[]) => void
  /** 使用者在畫布要求刪除區塊 */
  onDeleteSection?: (sectionId: string) => void
}

export function useEditorCanvasMessages(
  frame: Ref<HTMLIFrameElement | null>,
  handlers: EditorCanvasHandlers = {}
) {
  /** 畫布是否已回報 cms:ready（重載 iframe 後要 reset） */
  const ready = ref(false)

  function post(message: CanvasParentMessage) {
    if (!import.meta.client) return
    const win = frame.value?.contentWindow
    if (!win) return
    // 訊息只承載純資料：先轉成普通 JSON 再傳，
    // 否則 Vue 響應式 Proxy（如 ref 內的 selection）會令 postMessage 拋 DataCloneError
    win.postMessage(JSON.parse(JSON.stringify(message)), window.location.origin)
  }

  function reset() {
    ready.value = false
  }

  function onMessage(event: MessageEvent) {
    if (event.origin !== window.location.origin) return
    if (!frame.value || event.source !== frame.value.contentWindow) return

    const message = parseCanvasMessage(event.data)
    if (!message) return

    switch (message.type) {
      case CANVAS_MESSAGE.ready:
        ready.value = true
        handlers.onReady?.()
        break
      case CANVAS_MESSAGE.select:
        handlers.onSelect?.(message.selection)
        break
      case CANVAS_MESSAGE.reorderSections:
        handlers.onReorderSections?.(message.ids)
        break
      case CANVAS_MESSAGE.reorderTourItems:
        handlers.onReorderTourItems?.(message.sectionId, message.codes)
        break
      case CANVAS_MESSAGE.deleteSection:
        handlers.onDeleteSection?.(message.sectionId)
        break
      default:
        // 父 → 畫布的訊息不在這裡處理
        break
    }
  }

  onMounted(() => window.addEventListener('message', onMessage))
  onBeforeUnmount(() => window.removeEventListener('message', onMessage))

  return { ready, post, reset }
}
