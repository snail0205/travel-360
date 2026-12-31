<script setup lang="ts">
/**
 * 同步中心右側抽屜（異常詳情 / 運行詳情共用）。
 * Teleport 到 body，樣式在 admin-sync.css（.sync-drawer*）。
 */
const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) emit('close')
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <template v-if="open">
      <div class="sync-drawer-mask" aria-hidden="true" @click="emit('close')" />
      <aside class="sync-drawer" role="dialog" aria-modal="true" :aria-label="title">
        <header class="sync-drawer-head">
          <h2>{{ title }}</h2>
          <button class="sync-icon-btn" type="button" aria-label="關閉抽屜" @click="emit('close')">
            <UIcon name="i-lucide-x" />
          </button>
        </header>
        <div class="sync-drawer-body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="sync-drawer-foot">
          <slot name="footer" />
        </footer>
      </aside>
    </template>
  </Teleport>
</template>
