<script setup lang="ts">
/**
 * 內容分佈（工作台用）。
 * 資料由 GET /api/admin/dashboard 的 distribution 欄位提供（各內容實體 + 旅行團的總數）。
 * 環形圖呈現佔比，右側圖例直接標出「數量（百分比）」，中心顯示總筆數。
 */
import type { EChartsOption } from 'echarts'

export interface DistributionItem {
  key: string
  label: string
  count: number
}

const props = defineProps<{ items: DistributionItem[] }>()

/** 以品牌綠為主、灰藍為輔的分佈配色（沿用後台墨色 / 品牌綠體系） */
const PALETTE = ['#0e7a4a', '#16a36a', '#5fbd8d', '#9ccdb5', '#c9b880', '#a9b4c2', '#d7dee8']

/** 只保留有資料的項目，避免圖例出現一堆 0 值 */
const visible = computed(() => props.items.filter(i => i.count > 0))

const total = computed(() => visible.value.reduce((sum, i) => sum + i.count, 0))

const percentOf = (count: number) => (total.value ? Math.round((count / total.value) * 100) : 0)

const option = computed<EChartsOption>(() => ({
  tooltip: {
    trigger: 'item',
    formatter: '{b}：{c}（{d}%）',
    backgroundColor: '#0f172a',
    borderWidth: 0,
    textStyle: { color: '#fff', fontSize: 12 },
    padding: [6, 10]
  },
  series: [
    {
      type: 'pie',
      radius: ['64%', '88%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: false,
      label: { show: false },
      labelLine: { show: false },
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      data: visible.value.map((item, index) => ({
        name: item.label,
        value: item.count,
        itemStyle: { color: PALETTE[index % PALETTE.length] }
      }))
    }
  ]
}))
</script>

<template>
  <div class="cms-donut">
    <div class="cms-donut-chart">
      <BaseChart :option="option" height="176px" />
      <div class="cms-donut-center">
        <span class="cms-donut-value">{{ total }}</span>
        <span class="cms-donut-label">筆內容</span>
      </div>
    </div>
    <ul class="cms-donut-legend">
      <li v-for="(item, index) in visible" :key="item.key">
        <span class="cms-legend-item">
          <i class="cms-legend-dot" :style="{ background: PALETTE[index % PALETTE.length] }" />
          {{ item.label }}
        </span>
        <span class="cms-donut-count">{{ item.count }}（{{ percentOf(item.count) }}%）</span>
      </li>
    </ul>
  </div>
</template>
