/**
 * 編輯器復原 / 重做（頂欄 undo / redo 按鈕用）。
 *
 * 做法：以 JSON 快照為單位，深度監聽文檔變化並做 400ms 防抖後入棧；
 * 還原時暫停監聽，避免把還原動作本身又記一條歷史。
 * 每次載入 / 儲存後呼叫 reset() 把歷史清空並以當前內容作為起點。
 */
import { computed, nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'

export function useDocHistory<T>(source: Ref<T>, limit = 30) {
  const stack = ref<string[]>([JSON.stringify(source.value)])
  const index = ref(0)
  let timer: ReturnType<typeof setTimeout> | null = null
  let restoring = false

  function push(json: string) {
    if (json === stack.value[index.value]) return
    stack.value = stack.value.slice(0, index.value + 1)
    stack.value.push(json)
    if (stack.value.length > limit + 1) stack.value.shift()
    index.value = stack.value.length - 1
  }

  /** 把待入棧的防抖內容立即寫入（undo / redo 前呼叫，確保最新編輯不丟） */
  function flush() {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    push(JSON.stringify(source.value))
  }

  watch(
    source,
    () => {
      if (restoring) return
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        push(JSON.stringify(source.value))
      }, 400)
    },
    { deep: true }
  )

  function apply(json: string) {
    restoring = true
    source.value = JSON.parse(json) as T
    // 等 watcher（pre flush）在這輪更新跑完再恢復監聽
    void nextTick(() => {
      restoring = false
    })
  }

  function undo() {
    flush()
    if (index.value <= 0) return
    index.value -= 1
    apply(stack.value[index.value]!)
  }

  function redo() {
    flush()
    if (index.value >= stack.value.length - 1) return
    index.value += 1
    apply(stack.value[index.value]!)
  }

  /** 載入 / 儲存成功後重置歷史起點 */
  function reset() {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    stack.value = [JSON.stringify(source.value)]
    index.value = 0
  }

  onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
  })

  return {
    canUndo: computed(() => index.value > 0),
    canRedo: computed(() => index.value < stack.value.length - 1),
    undo,
    redo,
    reset
  }
}
