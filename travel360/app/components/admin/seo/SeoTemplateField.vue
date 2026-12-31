<script setup lang="ts">
/**
 * SEO 模板欄位：把 %%key%% 變數渲染成「中文名」膠囊，頁面不顯示任何原始符號。
 * 對外仍以 %%key%% 形式雙向綁定（存庫格式不變），因此不影響後端校驗與渲染。
 */
const props = withDefaults(
  defineProps<{
    modelValue: string
    tokens: { key: string; label: string }[]
    placeholder?: string
    multiline?: boolean
    id?: string
  }>(),
  { placeholder: '', multiline: false, id: undefined }
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const editor = ref<HTMLElement | null>(null)
const composing = ref(false)

const TOKEN_RE = /%%([A-Za-z0-9_]+)%%/g

function labelOf(key: string): string {
  return props.tokens.find(token => token.key === key)?.label ?? key
}

/** 依模板字串重建 DOM：純文字 + 變數膠囊（膠囊為不可編輯的原子節點） */
function render(value: string): void {
  const root = editor.value
  if (!root) return
  root.textContent = ''
  const text = value ?? ''
  let last = 0
  let match: RegExpExecArray | null
  TOKEN_RE.lastIndex = 0
  while ((match = TOKEN_RE.exec(text)) !== null) {
    if (match.index > last) {
      root.appendChild(document.createTextNode(text.slice(last, match.index)))
    }
    const chip = document.createElement('span')
    chip.className = 'seo-tpl-chip'
    chip.setAttribute('contenteditable', 'false')
    chip.dataset.token = match[1]
    chip.textContent = labelOf(match[1]!)
    root.appendChild(chip)
    last = match.index + match[0].length
  }
  if (last < text.length) {
    root.appendChild(document.createTextNode(text.slice(last)))
  }
}

/** 由 DOM 還原成 %%key%% 模板字串 */
function serialize(node: Node): string {
  let out = ''
  node.childNodes.forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) {
      out += child.textContent ?? ''
    } else if (child instanceof HTMLElement && child.dataset.token) {
      out += `%%${child.dataset.token}%%`
    } else if (child instanceof HTMLElement && child.tagName === 'BR') {
      out += '\n'
    } else {
      out += serialize(child)
    }
  })
  return out
}

function emitValue(): void {
  const root = editor.value
  if (!root) return
  const value = serialize(root)
  if (value !== props.modelValue) emit('update:modelValue', value)
}

/** 以純文字節點插入（Enter 換行、粘貼），避免瀏覽器插入 <div> 造成序列化歧義 */
function insertText(text: string): void {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return
  const range = selection.getRangeAt(0)
  range.deleteContents()
  const node = document.createTextNode(text)
  range.insertNode(node)
  range.setStartAfter(node)
  range.collapse(true)
  selection.removeAllRanges()
  selection.addRange(range)
  emitValue()
}

function caretToEnd(): void {
  const root = editor.value
  if (!root) return
  const range = document.createRange()
  range.selectNodeContents(root)
  range.collapse(false)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

function onInput(): void {
  if (composing.value) return
  emitValue()
}

function onCompositionStart(): void {
  composing.value = true
}

function onCompositionEnd(): void {
  composing.value = false
  emitValue()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Enter') return
  event.preventDefault()
  if (props.multiline) insertText('\n')
}

function onPaste(event: ClipboardEvent): void {
  event.preventDefault()
  const raw = event.clipboardData?.getData('text/plain') ?? ''
  insertText(props.multiline ? raw : raw.replace(/\s*\n\s*/g, ' '))
}

watch(
  () => props.modelValue,
  value => {
    if (composing.value) return
    const root = editor.value
    if (!root || serialize(root) === value) return
    const focused = document.activeElement === root
    render(value ?? '')
    if (focused) caretToEnd()
  }
)

onMounted(() => render(props.modelValue ?? ''))
</script>

<template>
  <div class="seo-tpl" :class="{ 'is-multiline': multiline }">
    <div
      :id="id"
      ref="editor"
      class="seo-tpl-editor"
      :class="{ 'is-multiline': multiline }"
      contenteditable="true"
      role="textbox"
      :aria-multiline="multiline"
      spellcheck="false"
      @input="onInput"
      @keydown="onKeydown"
      @paste="onPaste"
      @compositionstart="onCompositionStart"
      @compositionend="onCompositionEnd"
    />
    <span v-if="!modelValue" class="seo-tpl-placeholder" :class="{ 'is-multiline': multiline }">
      {{ placeholder }}
    </span>
  </div>
</template>
