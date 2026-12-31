<script setup lang="ts">
/** 作用中區塊的浮動工具列：上移 / 下移 / 複製 / 刪除 */
withDefaults(
  defineProps<{
    label: string
    icon?: string
    canUp?: boolean
    canDown?: boolean
    canDuplicate?: boolean
    canDelete?: boolean
  }>(),
  { icon: 'i-lucide-pilcrow', canUp: true, canDown: true, canDuplicate: true, canDelete: true }
)

const emit = defineEmits<{
  'move-up': []
  'move-down': []
  duplicate: []
  delete: []
}>()
</script>

<template>
  <div class="ed-block-toolbar">
    <span class="ed-block-toolbar-type">
      <UIcon :name="icon" />
      <span>{{ label }}</span>
    </span>
    <span class="ed-divider" />
    <button class="ed-tb-btn" type="button" aria-label="上移區塊" :disabled="!canUp" @click="emit('move-up')">
      <UIcon name="i-lucide-arrow-up" />
    </button>
    <button class="ed-tb-btn" type="button" aria-label="下移區塊" :disabled="!canDown" @click="emit('move-down')">
      <UIcon name="i-lucide-arrow-down" />
    </button>
    <button
      v-if="canDuplicate"
      class="ed-tb-btn"
      type="button"
      aria-label="複製區塊"
      @click="emit('duplicate')"
    >
      <UIcon name="i-lucide-copy" />
    </button>
    <button
      v-if="canDelete"
      class="ed-tb-btn is-danger"
      type="button"
      aria-label="刪除區塊"
      @click="emit('delete')"
    >
      <UIcon name="i-lucide-trash-2" />
    </button>
  </div>
</template>
