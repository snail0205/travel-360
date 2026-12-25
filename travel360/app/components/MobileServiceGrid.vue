<template>
  <section class="m-services">
    <div class="container">
      <nav class="m-services__grid" aria-label="服務分類">
        <NuxtLink
          v-for="item in items"
          :key="item.label"
          :to="item.to"
          class="m-services__item"
        >
          <span class="m-services__icon" :style="{ background: item.bg, color: item.color }">
            <UIcon :name="item.icon" />
          </span>
          <span class="m-services__label">{{ item.label }}</span>
        </NuxtLink>
      </nav>
    </div>
  </section>
</template>

<script setup lang="ts">
// 服務宮格：CMS 首頁裝修可傳入；為空時回退內建清單
interface ServiceItem {
  label: string
  icon: string
  bg: string
  color: string
  to: string
}

const props = withDefaults(defineProps<{ services?: ServiceItem[] }>(), { services: () => [] })

// 連結沿用站內既有分類（?cat=）與列表頁，未開放的服務指向「全部產品」
const defaultServices: ServiceItem[] = [
  { label: '機票', icon: 'i-lucide-plane', bg: '#e6f0ff', color: '#2563eb', to: '/category?cat=free' },
  { label: '酒店', icon: 'i-lucide-building-2', bg: '#e5f7ef', color: '#0f9d58', to: '/category?cat=free' },
  { label: '高鐵', icon: 'i-lucide-train-front', bg: '#efe8ff', color: '#7c3aed', to: '/high-speed-rail' },
  { label: '旅行團', icon: 'i-lucide-users', bg: '#ffe8ec', color: '#e23744', to: '/category' },
  { label: '廣東短線', icon: 'i-lucide-luggage', bg: '#e6f4ff', color: '#0ea5e9', to: '/#guangdong' },
  { label: '當地參團', icon: 'i-lucide-map-pin', bg: '#fff0e4', color: '#f97316', to: '/category' },
  { label: '訂製包團', icon: 'i-lucide-sliders-horizontal', bg: '#ecebff', color: '#6366f1', to: '/category' },
  { label: '高鐵票', icon: 'i-lucide-train-front', bg: '#e2f6f9', color: '#0891b2', to: '/category?cat=china-long' },
  { label: '船票', icon: 'i-lucide-ship-wheel', bg: '#e8f0ff', color: '#2563eb', to: '/category?cat=cruise' },
  { label: '門票/體驗', icon: 'i-lucide-ticket', bg: '#ffe9f0', color: '#db2777', to: '/category?cat=ticket' },
  { label: '當地玩樂', icon: 'i-lucide-party-popper', bg: '#e9f7e6', color: '#16a34a', to: '/category?cat=ticket' },
  { label: '全部產品', icon: 'i-lucide-layout-grid', bg: '#eef1f5', color: '#475569', to: '/category' }
]

const items = computed(() => (props.services.length ? props.services : defaultServices))
</script>

<style scoped>
.m-services {
  padding: 12px 0 4px;
}

.m-services__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px 0;
  padding: 14px 8px;
  background: #fff;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.m-services__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 6px 2px;
  border-radius: var(--radius-md);
  transition: var(--transition);
}

.m-services__item:active {
  background: var(--color-primary-light);
}

.m-services__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  font-size: 1.375rem;
}

.m-services__label {
  font-size: 0.75rem;
  color: var(--color-text);
}
</style>
