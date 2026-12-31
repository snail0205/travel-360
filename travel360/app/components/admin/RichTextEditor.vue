<script setup lang="ts">
/**
 * 受控富文本編輯器（法務條款正文用）。
 * - 工具列只提供白名單內的結構標籤（標題 / 段落 / 列表 / 強調 / 連結 / 引言）
 * - 內容以 HTML 字串 v-model 進出；落庫前服務端會再過一次 sanitize-html 白名單清洗
 * - 避免直接以 v-html 綁定造成游標跳動：只在外部值與目前 DOM 不一致時回寫
 */
const props = withDefaults(defineProps<{ modelValue: string; placeholder?: string }>(), {
  placeholder: '輸入正文…'
})
const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const editor = ref<HTMLElement | null>(null)
const focused = ref(false)

const TOOLS = [
  { cmd: 'formatBlock', value: 'h3', label: '標題', title: '小標題' },
  { cmd: 'bold', value: '', label: '粗', title: '粗體', bold: true },
  { cmd: 'italic', value: '', label: '斜', title: '斜體', italic: true },
  { cmd: 'insertUnorderedList', value: '', label: '清單', title: '無序列表' },
  { cmd: 'insertOrderedList', value: '', label: '編號', title: '有序列表' },
  { cmd: 'formatBlock', value: 'blockquote', label: '引言', title: '引言' },
  { cmd: 'formatBlock', value: 'p', label: '段落', title: '段落' }
]

function syncFromDom() {
  emit('update:modelValue', editor.value?.innerHTML ?? '')
}

function apply(cmd: string, value: string) {
  editor.value?.focus()
  // document.execCommand 雖已不建議，但對這種受控白名單富文本仍是最輕量且可用的方案
  if (value) document.execCommand(cmd, false, value)
  else document.execCommand(cmd)
  syncFromDom()
}

function addLink() {
  const url = window.prompt('輸入連結網址（如 https://… 或 /about-us）')
  if (!url) return
  editor.value?.focus()
  document.execCommand('createLink', false, url)
  syncFromDom()
}

function onBlur() {
  focused.value = false
  syncFromDom()
}

onMounted(() => {
  if (editor.value && editor.value.innerHTML !== props.modelValue) {
    editor.value.innerHTML = props.modelValue || ''
  }
})

watch(
  () => props.modelValue,
  (value) => {
    if (!editor.value) return
    // 正在輸入時 DOM 才是最新來源，不回寫以免游標跳動
    if (focused.value) return
    if (editor.value.innerHTML !== (value || '')) {
      editor.value.innerHTML = value || ''
    }
  }
)
</script>

<template>
  <div class="rte">
    <div class="rte-toolbar" role="toolbar" aria-label="富文本工具列">
      <button
        v-for="tool in TOOLS"
        :key="tool.title"
        type="button"
        class="rte-btn"
        :title="tool.title"
        :style="{ fontWeight: tool.bold ? 700 : 400, fontStyle: tool.italic ? 'italic' : 'normal' }"
        @mousedown.prevent
        @click="apply(tool.cmd, tool.value)"
      >
        {{ tool.label }}
      </button>
      <button type="button" class="rte-btn" title="插入連結" @mousedown.prevent @click="addLink">連結</button>
    </div>
    <div
      ref="editor"
      class="rte-editor"
      :data-placeholder="placeholder"
      contenteditable="true"
      @input="syncFromDom"
      @focus="focused = true"
      @blur="onBlur"
    />
  </div>
</template>

<style scoped>
.rte {
  border: 1px solid #d1d5db;
  border-radius: 6px;
  overflow: hidden;
}

.rte-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px;
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
}

.rte-btn {
  min-width: 34px;
  padding: 3px 8px;
  font-size: 12px;
  color: #374151;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  cursor: pointer;
}

.rte-btn:hover {
  background: #f3f4f6;
}

.rte-editor {
  min-height: 140px;
  padding: 12px;
  font-size: 14px;
  line-height: 1.7;
  color: #111827;
  background: #fff;
  outline: none;
}

.rte-editor:empty::before {
  content: attr(data-placeholder);
  color: #9ca3af;
}

.rte-editor :deep(p) {
  margin: 0 0 8px;
}

.rte-editor :deep(ul),
.rte-editor :deep(ol) {
  margin: 0 0 8px;
  padding-left: 20px;
}

.rte-editor :deep(blockquote) {
  margin: 0 0 8px;
  padding-left: 12px;
  border-left: 3px solid #d1d5db;
  color: #4b5563;
}

.rte-editor :deep(a) {
  color: var(--cms-brand);
  text-decoration: underline;
}
</style>
