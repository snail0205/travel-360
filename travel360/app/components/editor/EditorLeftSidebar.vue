<script setup lang="ts">
/**
 * 編輯器左側面板（272px）：區塊庫（可搜尋＋插入）與文件大綱（點擊捲動）兩個頁簽。
 * 區塊清單 / 大綱都由各編輯頁依自身資料模型傳入，面板本身不認識具體內容類型。
 */
interface InserterItem {
  type: string
  label: string
  icon: string
  brand?: boolean
}
interface InserterGroup {
  label: string
  items: InserterItem[]
}
interface OutlineItem {
  id: string
  label: string
  level: 2 | 3
}

const props = withDefaults(
  defineProps<{
    groups: InserterGroup[]
    outline: OutlineItem[]
    activeOutlineId?: string
    collapsed?: boolean
    /** 大綱分頁的標題（不同內容類型可用不同稱呼） */
    outlineTitle?: string
  }>(),
  { activeOutlineId: '', collapsed: false, outlineTitle: '文章結構' }
)

const emit = defineEmits<{
  insert: [type: string]
  jump: [id: string]
}>()

const tab = ref<'blocks' | 'outline'>('blocks')
const keyword = ref('')

const filteredGroups = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return props.groups
    .map(group => ({
      ...group,
      items: q ? group.items.filter(item => item.label.toLowerCase().includes(q)) : group.items
    }))
    .filter(group => group.items.length > 0)
})
</script>

<template>
  <aside class="ed-left" :class="{ 'is-collapsed': collapsed }" aria-label="區塊與文件大綱">
    <div class="ed-tabs">
      <button class="ed-tab" :class="{ 'is-active': tab === 'blocks' }" type="button" @click="tab = 'blocks'">
        區塊
      </button>
      <button class="ed-tab" :class="{ 'is-active': tab === 'outline' }" type="button" @click="tab = 'outline'">
        文件大綱
      </button>
    </div>

    <div v-show="tab === 'blocks'" class="ed-panel">
      <div class="ed-search">
        <UIcon name="i-lucide-search" class="ed-search-icon" />
        <input v-model="keyword" class="ed-search-input" type="search" placeholder="搜尋區塊…" aria-label="搜尋區塊" />
      </div>

      <div v-for="group in filteredGroups" :key="group.label" class="ed-block-group">
        <div class="ed-group-title">{{ group.label }}</div>
        <div class="ed-block-grid">
          <button
            v-for="item in group.items"
            :key="item.type"
            class="ed-block-item"
            type="button"
            @click="emit('insert', item.type)"
          >
            <UIcon :name="item.icon" class="ed-block-item-icon" :class="{ 'is-brand': item.brand }" />
            <span>{{ item.label }}</span>
          </button>
        </div>
      </div>

      <p v-if="!filteredGroups.length" class="ed-empty-hint">沒有符合的區塊</p>
    </div>

    <div v-show="tab === 'outline'" class="ed-panel">
      <div class="ed-group-title">{{ outlineTitle }}</div>
      <nav class="ed-outline" aria-label="文件大綱">
        <button
          v-for="item in outline"
          :key="item.id"
          class="ed-outline-item"
          :class="{ 'is-active': item.id === activeOutlineId, 'is-child': item.level === 3 }"
          type="button"
          @click="emit('jump', item.id)"
        >
          <span class="ed-outline-tag">H{{ item.level }}</span>
          <span class="ed-outline-label">{{ item.label || '（未命名章節）' }}</span>
        </button>
      </nav>
      <p v-if="!outline.length" class="ed-empty-hint">尚無標題可產生大綱</p>
    </div>
  </aside>
</template>
