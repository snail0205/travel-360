<template>
  <NuxtLink :to="`/tour/${tour.id}`" class="tour-card">
    <div class="card-image">
      <NuxtImg
        :src="tour.image"
        :alt="tour.title"
        width="400"
        height="200"
        sizes="xs:100vw sm:50vw md:33vw lg:320px"
        loading="lazy"
      />
      <div class="card-tags">
        <span v-for="tag in tour.tags" :key="tag" class="tag" :class="getTagClass(tag)">
          {{ tag }}
        </span>
      </div>
      <div class="card-duration">{{ tour.duration }}</div>
    </div>
    <div class="card-body">
      <div class="card-code">{{ tour.code }}</div>
      <h3 class="card-title">{{ tour.title }}</h3>
      <p class="card-subtitle">{{ tour.highlight }}</p>
      <div class="card-meta">
        <span class="meta-item">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          {{ tour.departure }}
        </span>
        <span class="meta-rating">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
          {{ tour.rating }}
        </span>
      </div>
      <div class="card-footer">
        <div class="price">
          <span class="currency">HK$</span>
          <span class="amount">{{ tour.price }}</span>
          <span class="unit">/ 位起</span>
          <span v-if="tour.originalPrice" class="original">HK${{ tour.originalPrice }}</span>
        </div>
        <span class="sold">{{ tour.sold }}人已報</span>
      </div>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { Tour } from '~/data/tours'

defineProps<{ tour: Tour }>()

function getTagClass(tag: string): string {
  if (tag.includes('優惠') || tag.includes('特惠')) return 'tag-promo'
  if (tag.includes('熱賣') || tag.includes('新')) return 'tag-hot'
  return 'tag-new'
}
</script>

<style scoped>
.tour-card {
  display: block;
  background: #fff;
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  transition: var(--transition);
}

.tour-card:hover {
  transform: translateY(-6px);
  box-shadow: var(--shadow-hover);
}

.card-image {
  position: relative;
  height: 200px;
  overflow: hidden;
}

.card-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.tour-card:hover .card-image img {
  transform: scale(1.08);
}

.card-tags {
  position: absolute;
  top: 12px;
  left: 12px;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.tag {
  backdrop-filter: blur(8px);
  background: rgba(255, 255, 255, 0.92);
}

.card-duration {
  position: absolute;
  bottom: 12px;
  right: 12px;
  padding: 4px 10px;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  border-radius: 20px;
  font-size: 0.75rem;
  font-weight: 500;
}

.card-body {
  padding: 16px 18px 18px;
}

.card-code {
  font-size: 0.75rem;
  color: var(--color-primary);
  font-weight: 600;
  margin-bottom: 4px;
}

.card-title {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text);
  line-height: 1.4;
  margin-bottom: 6px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-subtitle {
  font-size: 0.8125rem;
  color: var(--color-text-light);
  line-height: 1.5;
  margin-bottom: 12px;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border-light);
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  color: var(--color-text-light);
}

.meta-item svg {
  width: 14px;
  height: 14px;
}

.meta-rating {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8125rem;
  color: var(--color-warning);
  font-weight: 600;
}

.meta-rating svg {
  width: 14px;
  height: 14px;
}

.card-footer {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}

.price {
  display: flex;
  align-items: baseline;
  gap: 2px;
}

.currency {
  font-size: 0.8125rem;
  color: var(--color-accent);
  font-weight: 600;
}

.amount {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--color-accent);
  line-height: 1;
}

.unit {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.original {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  text-decoration: line-through;
  margin-left: 4px;
}

.sold {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
</style>
