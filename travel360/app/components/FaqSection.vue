<template>
  <section class="faq-section">
    <div class="container">
      <h2 v-if="title" class="faq-section__title">{{ title }}</h2>

      <div class="faq-section__list">
        <div v-for="(group, groupIndex) in groups" :key="group.category || groupIndex" class="faq-section__group">
          <h3 v-if="group.category" class="faq-section__category">{{ group.category }}</h3>
          <UAccordion
            :items="itemsOf(group)"
            :default-value="groupIndex === 0 ? '0' : undefined"
            :ui="{ body: 'whitespace-pre-line leading-7' }"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { AccordionItem } from '@nuxt/ui'
import type { FaqGroup } from '~/data/faqs'

const props = defineProps<{
  groups: FaqGroup[]
  title?: string
}>()

// 全域編號：Q1…Qn 跨分類連續
const index = computed(() => {
  let n = 0
  return props.groups.map(group => ({
    ...group,
    items: group.items.map(item => ({
      label: `Q${++n}：${item.q}`,
      content: item.a.join('\n')
    }))
  }))
})

function itemsOf(group: FaqGroup): AccordionItem[] {
  return index.value.find(item => item.category === group.category)?.items ?? []
}
</script>

<style scoped>
.faq-section__title {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text);
  text-align: center;
  margin-bottom: 24px;
}

.faq-section__list {
  max-width: 960px;
  margin: 0 auto;
  padding: 8px 32px 16px;
  background: #fff;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.faq-section__category {
  padding: 18px 0 2px;
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--color-text);
}

@media (max-width: 640px) {
  .faq-section__title {
    font-size: 1.25rem;
  }

  .faq-section__list {
    padding: 4px 16px 12px;
  }
}
</style>
