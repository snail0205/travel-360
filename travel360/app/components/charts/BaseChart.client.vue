<script setup lang="ts">
/**
 * ECharts 基礎封裝（僅客戶端渲染）。
 *
 * 為何用 .client.vue：ECharts 需要真實 DOM 才能量測容器尺寸，SSR 期間渲染會失敗，
 * 因此只在瀏覽器掛載後才建立實例；伺服器端輸出一個佔位容器，避免版面跳動。
 *
 * 用法：各業務圖表把組裝好的 option 傳進來即可，這裡統一負責：
 *   - 只註冊實際用到的圖表 / 元件（按需引入，避免整包 echarts 進入產物）
 *   - 開啟 autoresize，容器尺寸變化時自動重繪
 */
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import type { EChartsOption } from 'echarts'

use([CanvasRenderer, BarChart, LineChart, PieChart, GridComponent, LegendComponent, TooltipComponent])

withDefaults(defineProps<{ option: EChartsOption; height?: string }>(), { height: '224px' })
</script>

<template>
  <VChart class="cms-chart" :option="option" autoresize :style="{ height }" />
</template>

<style scoped>
.cms-chart {
  width: 100%;
}
</style>
