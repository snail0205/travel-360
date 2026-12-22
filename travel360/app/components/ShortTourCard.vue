<template>
  <!-- 封面图自带海报文案与价格，不叠加任何 HTML 文案/角标 -->
  <NuxtLink :to="`/tour/${tour.id}`" class="short-card">
    <div class="short-card__cover">
      <NuxtImg
        :src="tour.imageUrl"
        :alt="tour.title"
        width="400"
        height="296"
        sizes="xs:100vw sm:50vw md:33vw lg:320px"
        loading="lazy"
      />
    </div>

    <div class="short-card__body">
      <p class="short-card__schedule">{{ tour.departureSchedule }}</p>
      <h3 class="short-card__title">{{ tour.title }}</h3>

      <div class="short-card__meta">
        <span class="short-card__code">團號:{{ tour.tourCode }}</span>
        <span class="short-card__price">{{ tour.days }}天 ${{ tour.price }}+</span>
      </div>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { ShortTour } from '~/data/tours'

defineProps<{ tour: ShortTour }>()
</script>

<style scoped>
.short-card {
  display: flex;
  flex-direction: column;
  /* 不設 height:100%：flex/grid 容器預設 align-items:stretch 已可令卡片等高；
     一旦指定高度，項目 cross-size 不再是 auto，stretch 便失效，
     橫向滑動軌道內各卡會退回按自身內容高度顯示（日期/標題多一行的卡就更高，meta 行錯位） */
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  transition: var(--transition);
}

.short-card:hover {
  transform: translateY(-3px);
  border-color: var(--color-border-light);
  box-shadow: var(--shadow-md);
}

.short-card__cover {
  /* 8 张封面图比例一致（1600×1183 ≈ 1.35:1），按原比例展示不裁切图上的团号与价格 */
  aspect-ratio: 1600 / 1183;
  background: #eef1f5;
}

.short-card__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.short-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 12px 14px 14px;
}

/* 第 1 行：出發時間（最多 2 行，超出以 … 省略，避免個別卡片因日期過長而拉高整行） */
.short-card__schedule {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 6px;
  font-size: 0.8125rem;
  color: var(--color-accent);
}

/* 第 2 行：產品標題（最多 3 行） */
.short-card__title {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 12px;
  font-size: 0.875rem;
  font-weight: 400;
  line-height: 1.5;
  color: var(--color-text);
}

/* 第 3 行：團號 + 天數價格 */
.short-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--color-border-light);
}

.short-card__code {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.short-card__price {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-accent);
  white-space: nowrap;
}
</style>
