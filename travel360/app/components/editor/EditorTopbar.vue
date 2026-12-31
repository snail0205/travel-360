<script setup lang="ts">
/**
 * 全屏編輯器頂欄（對應設計稿 64px 工具列）：
 * 左側：返回列表 / 品牌 / 切換左側區塊面板 / 復原重做 / 儲存狀態
 * 右側：預覽 / 儲存草稿 / 發佈 / 更多操作（檢視前台、撤回、刪除）
 */
const props = withDefaults(
  defineProps<{
    backTo: string
    backLabel?: string
    status: string
    dirty: boolean
    busy: boolean
    saving?: boolean
    saveError?: boolean
    frontPath?: string | null
    canUndo?: boolean
    canRedo?: boolean
    sidebarCollapsed?: boolean
    /** 是否在「更多」選單顯示刪除操作（首頁等單例文件不需要） */
    showDelete?: boolean
    /** 隱藏右側文件操作（由外部透過 center 插槽提供自己的操作） */
    hideActions?: boolean
  }>(),
  { backLabel: '返回列表', sidebarCollapsed: false, showDelete: true, hideActions: false }
)

const emit = defineEmits<{
  'toggle-sidebar': []
  undo: []
  redo: []
  preview: []
  save: []
  publish: []
  retract: []
  delete: []
}>()

type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

const SAVE_LABELS: Record<SaveState, string> = {
  saved: '已儲存',
  dirty: '有未儲存的修改',
  saving: '儲存中…',
  error: '儲存失敗'
}

const saveState = computed<SaveState>(() => {
  if (props.saving) return 'saving'
  if (props.saveError) return 'error'
  if (props.dirty) return 'dirty'
  return 'saved'
})

const saveIcon = computed(() => {
  if (saveState.value === 'error') return 'i-lucide-alert-circle'
  if (saveState.value === 'saving') return 'i-lucide-refresh-cw'
  return 'i-lucide-check'
})

const menuOpen = ref(false)
const menuRef = ref<HTMLElement | null>(null)

function retractFromMenu() {
  menuOpen.value = false
  emit('retract')
}

function deleteFromMenu() {
  menuOpen.value = false
  emit('delete')
}

function onDocPointerDown(event: MouseEvent) {
  if (!menuOpen.value) return
  const el = menuRef.value
  if (el && !el.contains(event.target as Node)) menuOpen.value = false
}

function onDocKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') menuOpen.value = false
}

onMounted(() => {
  document.addEventListener('mousedown', onDocPointerDown)
  document.addEventListener('keydown', onDocKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocPointerDown)
  document.removeEventListener('keydown', onDocKeydown)
})
</script>

<template>
  <header class="ed-topbar">
    <div class="ed-topbar-left">
      <NuxtLink :to="backTo" class="ed-back">
        <UIcon name="i-lucide-arrow-left" />
        <span>{{ backLabel }}</span>
      </NuxtLink>

      <span class="ed-divider" aria-hidden="true" />

      <div class="ed-brand">
        <img src="/favicon.ico" alt="T360 CMS" class="ed-brand-logo" />
        <span class="ed-brand-name">T360 CMS</span>
      </div>

      <button
        class="ed-icon-btn"
        :class="{ 'ed-icon-btn--primary': !sidebarCollapsed }"
        type="button"
        aria-label="切換左側區塊面板"
        title="切換區塊面板"
        @click="emit('toggle-sidebar')"
      >
        <UIcon name="i-lucide-plus" />
      </button>

      <div class="ed-history">
        <button class="ed-icon-btn" type="button" aria-label="復原" title="復原" :disabled="!canUndo" @click="emit('undo')">
          <UIcon name="i-lucide-undo-2" />
        </button>
        <button class="ed-icon-btn" type="button" aria-label="重做" title="重做" :disabled="!canRedo" @click="emit('redo')">
          <UIcon name="i-lucide-redo-2" />
        </button>
      </div>

      <span class="ed-save-chip" :class="`is-${saveState}`">
        <UIcon :name="saveIcon" :class="{ 'is-spinning': saveState === 'saving' }" />
        <span>{{ SAVE_LABELS[saveState] }}</span>
      </span>
    </div>

    <div v-if="$slots.center" class="ed-topbar-center">
      <slot name="center" />
    </div>

    <div v-if="!hideActions" class="ed-topbar-right">
      <button class="ed-btn" type="button" @click="emit('preview')">
        <UIcon name="i-lucide-eye" />
        <span>預覽</span>
      </button>

      <button class="ed-btn" type="button" :disabled="busy || !dirty" @click="emit('save')">
        {{ busy ? '處理中…' : '儲存草稿' }}
      </button>

      <button class="ed-btn ed-btn--primary" type="button" :disabled="busy" @click="emit('publish')">
        發佈
      </button>

      <div ref="menuRef" class="ed-menu-wrap">
        <button
          class="ed-icon-btn"
          type="button"
          aria-label="更多操作"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        >
          <UIcon name="i-lucide-more-vertical" />
        </button>

        <div v-if="menuOpen" class="ed-menu" role="menu">
          <a
            v-if="frontPath"
            class="ed-menu-item"
            :href="frontPath"
            target="_blank"
            rel="noopener"
            role="menuitem"
            @click="menuOpen = false"
          >
            <UIcon name="i-lucide-external-link" />
            <span>檢視前台</span>
          </a>
          <button
            v-if="status === 'published'"
            class="ed-menu-item"
            type="button"
            role="menuitem"
            :disabled="busy"
            @click="retractFromMenu"
          >
            <UIcon name="i-lucide-undo-2" />
            <span>撤回</span>
          </button>
          <template v-if="showDelete">
            <div class="ed-menu-sep" role="separator" />
            <button class="ed-menu-item is-danger" type="button" role="menuitem" :disabled="busy" @click="deleteFromMenu">
              <UIcon name="i-lucide-trash-2" />
              <span>移至垃圾桶</span>
            </button>
          </template>
        </div>
      </div>
    </div>
  </header>
</template>
