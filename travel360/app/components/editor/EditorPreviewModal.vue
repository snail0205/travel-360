<script setup lang="ts">
/**
 * 編輯器內預覽彈窗（對應設計稿 Preview Modal）。
 * 外殼（遮罩 / 標題列 / 關閉 / 捲動）由此元件負責，內文由各編輯頁透過預設插槽
 * 渲染當前草稿；右上角可選提供前台預覽連結（新分頁開 /guide|/destination?preview=1）。
 *
 * 用法：<EditorPreviewModal v-model:open="previewOpen" title="攻略預覽 — T360.hk" :href="previewPath">…</EditorPreviewModal>
 */
const open = defineModel<boolean>('open', { default: false })
withDefaults(defineProps<{ title?: string; href?: string | null }>(), {
  title: '內容預覽 — T360.hk',
  href: null
})

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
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
    <div v-if="open" class="ed-preview" @click.self="open = false">
      <div class="ed-preview-box" role="dialog" aria-modal="true" :aria-label="title">
        <header class="ed-preview-head">
          <span class="ed-preview-title">{{ title }}</span>
          <div class="ed-preview-actions">
            <a v-if="href" class="cms-btn cms-btn--sm" :href="href" target="_blank" rel="noopener">
              <UIcon name="i-lucide-external-link" />
              <span>前台預覽</span>
            </a>
            <button class="ed-tb-btn" type="button" aria-label="關閉預覽" @click="open = false">
              <UIcon name="i-lucide-x" />
            </button>
          </div>
        </header>
        <div class="ed-preview-body">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>
