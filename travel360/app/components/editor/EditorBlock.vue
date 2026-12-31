<script setup lang="ts">
/**
 * 畫布上的單一區塊外框：
 * - 聚焦或點擊時回報 activate，由頁面記錄目前作用中的區塊
 * - 作用中時才渲染 #toolbar 插槽（浮動工具列）
 */
defineProps<{ active?: boolean }>()
const emit = defineEmits<{ activate: [] }>()
</script>

<template>
  <div class="ed-block" :class="{ 'is-active': active }" @focusin="emit('activate')" @mousedown="emit('activate')">
    <template v-if="active">
      <slot name="toolbar" />
    </template>
    <slot />
  </div>
</template>
