<script setup lang="ts">
/**
 * 素材庫選擇彈窗（攻略與目的地編輯器共用）。
 * 用法：<EditorMediaPicker v-model:open="mediaOpen" @select="onSelect" />
 */
interface MediaItem {
  id: string
  url: string
  originalName: string | null
  alt: string | null
}

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ select: [url: string] }>()

const list = ref<MediaItem[]>([])
const loading = ref(false)
const keyword = ref('')
const maximized = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: { items: MediaItem[] } }>('/api/admin/media', {
      query: { q: keyword.value.trim() || undefined, pageSize: 48 }
    })
    list.value = res.data.items
  } catch {
    list.value = []
  } finally {
    loading.value = false
  }
}

/** 關鍵字即時篩選：輸入停頓後才請求，不再需要「搜尋」按鈕 */
function onSearch() {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => { void load() }, 250)
}

watch(open, (value) => {
  if (value) {
    maximized.value = false
    void load()
  }
})

function pick(item: MediaItem) {
  emit('select', item.url)
  open.value = false
}

function close() {
  open.value = false
}

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="ed-modal" @click.self="close">
      <div class="ed-modal-box" :class="{ 'is-max': maximized }" role="dialog" aria-modal="true" aria-label="選擇素材">
        <header class="ed-modal-head">
          <WindowLights
            can-maximize
            :maximized="maximized"
            @close="close"
            @toggle-maximize="maximized = !maximized"
          />
          <h3 class="ed-modal-title">選擇素材</h3>
        </header>

        <div class="ed-modal-toolbar">
          <div class="ed-search ed-modal-search">
            <UIcon name="i-lucide-search" class="ed-search-icon" />
            <input
              v-model="keyword"
              class="ed-search-input"
              type="search"
              placeholder="搜尋素材名稱…"
              @input="onSearch"
              @keydown.enter.prevent="load"
            />
          </div>
        </div>

        <div class="ed-modal-body">
          <div v-if="loading" class="ed-empty-hint">載入中…</div>
          <div v-else-if="!list.length" class="ed-empty-hint">沒有符合的素材</div>
          <div v-else class="ed-media-grid">
            <button v-for="item in list" :key="item.id" class="ed-media-cell" type="button" @click="pick(item)">
              <img :src="item.url" :alt="item.alt || item.originalName || ''" loading="lazy" />
              <span class="ed-media-name">{{ item.originalName || item.url }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
