<script setup lang="ts">
/**
 * 內容發佈趨勢（工作台用）。
 * 資料由 GET /api/admin/dashboard 的 trend 欄位提供，分近 7 天 / 近 30 天 / 近 12 個月三種粒度。
 * 以分組柱狀圖呈現「已發佈」與「已更新」兩個系列，切換範圍只改圖表資料、不重新請求。
 */
import type { EChartsOption } from 'echarts'

export interface TrendPoint {
  label: string
  published: number
  updated: number
}
export interface TrendSeries {
  '7d': TrendPoint[]
  '30d': TrendPoint[]
  '12m': TrendPoint[]
}

const props = defineProps<{ series: TrendSeries }>()

const RANGES = [
  { value: '7d', label: '近 7 天' },
  { value: '30d', label: '近 30 天' },
  { value: '12m', label: '近 12 個月' }
] as const

const range = ref<(typeof RANGES)[number]['value']>('7d')

const option = computed<EChartsOption>(() => {
  const points = props.series[range.value] ?? []
  return {
    grid: { left: 4, right: 8, top: 14, bottom: 2, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: '#0f172a',
      borderWidth: 0,
      textStyle: { color: '#fff', fontSize: 12 },
      padding: [6, 10]
    },
    xAxis: {
      type: 'category',
      data: points.map(p => p.label),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#e7ebf0' } },
      axisLabel: { color: '#94a3b8', fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: '#eef1f6' } },
      axisLabel: { color: '#94a3b8', fontSize: 11 }
    },
    series: [
      {
        name: '已發佈',
        type: 'bar',
        data: points.map(p => p.published),
        barMaxWidth: 14,
        barGap: '30%',
        itemStyle: { color: '#0e7a4a', borderRadius: [3, 3, 0, 0] }
      },
      {
        name: '已更新',
        type: 'bar',
        data: points.map(p => p.updated),
        barMaxWidth: 14,
        itemStyle: { color: '#16a36a', opacity: 0.45, borderRadius: [3, 3, 0, 0] }
      }
    ]
  }
})
</script>

<template>
  <div class="cms-chart-block">
    <div class="cms-range-tabs" role="tablist" aria-label="發佈趨勢時間範圍">
      <button
        v-for="item in RANGES"
        :key="item.value"
        class="cms-range-tab"
        :class="{ 'is-active': range === item.value }"
        type="button"
        role="tab"
        :aria-selected="range === item.value"
        @click="range = item.value"
      >
        {{ item.label }}
      </button>
    </div>
    <div class="cms-chart-body">
      <BaseChart :option="option" height="210px" />
    </div>
    <div class="cms-legend">
      <span class="cms-legend-item">
        <i class="cms-legend-dot" style="background: #0e7a4a" />已發佈內容
      </span>
      <span class="cms-legend-item">
        <i class="cms-legend-dot" style="background: #16a36a; opacity: 0.45" />已更新內容
      </span>
    </div>
  </div>
</template>
