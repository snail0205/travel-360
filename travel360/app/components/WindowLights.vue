<script setup lang="ts">
/**
 * macOS 風格視窗控制鈕（紅關閉 / 黃最小化 / 綠最大化）。
 * 符號（✕ / − / +）比照 macOS：整組滑鼠移入時才顯示。
 * 只負責外觀與事件；視窗尺寸與狀態由使用方持有。
 */
withDefaults(defineProps<{ canMaximize?: boolean; maximized?: boolean }>(), {
  canMaximize: false,
  maximized: false
})
const emit = defineEmits<{ close: []; 'toggle-maximize': [] }>()
</script>

<template>
  <div class="win-lights">
    <button type="button" class="win-dot win-dot--close" title="關閉" aria-label="關閉" @click="emit('close')">
      <svg class="win-glyph" viewBox="0 0 8 8" aria-hidden="true">
        <path d="M2.1 2.1 5.9 5.9M5.9 2.1 2.1 5.9" />
      </svg>
    </button>
    <button type="button" class="win-dot win-dot--min" title="最小化" aria-label="最小化" disabled>
      <svg class="win-glyph" viewBox="0 0 8 8" aria-hidden="true">
        <path d="M1.9 4H6.1" />
      </svg>
    </button>
    <button
      type="button"
      class="win-dot win-dot--max"
      :title="maximized ? '還原' : '最大化'"
      :aria-label="maximized ? '還原' : '最大化'"
      :disabled="!canMaximize"
      @click="emit('toggle-maximize')"
    >
      <svg class="win-glyph" viewBox="0 0 8 8" aria-hidden="true">
        <path d="M4 1.9V6.1M1.9 4H6.1" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.win-lights {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.win-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  padding: 0;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  transition: filter 0.15s ease;
}
.win-dot:hover:not(:disabled) {
  filter: brightness(0.9);
}
.win-dot:disabled {
  cursor: default;
}
/* 符號預設隱藏，滑鼠移入整組時才顯示（macOS 行為） */
.win-glyph {
  width: 8px;
  height: 8px;
  opacity: 0;
  transition: opacity 0.12s ease;
}
.win-lights:hover .win-glyph {
  opacity: 1;
}
.win-glyph path {
  fill: none;
  stroke: rgba(0, 0, 0, 0.55);
  stroke-width: 1.3;
  stroke-linecap: round;
}
.win-dot--close {
  background: #ff5f57;
}
.win-dot--min {
  background: #febc2e;
}
.win-dot--max {
  background: #28c840;
}
</style>
