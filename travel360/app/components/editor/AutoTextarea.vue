<script setup lang="ts">
/**
 * 隨內容自動撐高的 textarea（編輯器內所有段落 / 富文欄位共用）。
 * 為什麼不用 contenteditable：現有資料模型全是純文字字串，textarea 讀寫更穩、游標行為一致。
 */
const model = defineModel<string>({ default: '' })
const el = ref<HTMLTextAreaElement | null>(null)

function resize() {
  const node = el.value
  if (!node) return
  node.style.height = 'auto'
  node.style.height = `${node.scrollHeight}px`
}

onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
})

watch(model, () => void nextTick(resize), { flush: 'post' })
</script>

<template>
  <textarea ref="el" v-model="model" rows="1" @input="resize" />
</template>
