<script setup lang="ts">
import { ref } from 'vue'
import { PhArrowRight, PhNewspaper } from '@phosphor-icons/vue'

const categories = ['Wszystkie', 'Realizacje', 'Nowe materiały', 'Park maszynowy'] as const
const activeCategory = ref<(typeof categories)[number]>('Wszystkie')

const placeholderPosts = [
  {
    slug: 'obudowa-elektroniki-petg-cf',
    category: 'Realizacje',
    title: 'Obudowa elektroniki przemysłowej z PETG-CF',
    excerpt: 'Przykładowy wpis weryfikujący routing do szczegółów realizacji.',
  },
  {
    slug: 'nowy-filament-asa-antracyt',
    category: 'Nowe materiały',
    title: 'Rozszerzenie oferty o materiał ASA odporny na UV',
    excerpt: 'Przykładowy wpis z kategorii Nowe materiały.',
  },
  {
    slug: 'kalibracja-neptune-4-pro-klipper',
    category: 'Park maszynowy',
    title: 'Szybki druk FDM na Klipperze — park maszynowy',
    excerpt: 'Przykładowy wpis z kategorii Park maszynowy.',
  },
]
</script>

<template>
  <section class="page-section">
    <div class="container">
      <header class="page-header">
        <span class="page-eyebrow">
          <PhNewspaper :size="16" weight="duotone" aria-hidden="true" />
          <span>Moduł Aktualności i Realizacji</span>
        </span>
        <h1 class="page-title">Nowości i realizacje</h1>
        <p class="page-subtitle">
          Szkielet listy wpisów generowanych docelowo z plików Markdown (SSG).
        </p>
      </header>

      <div class="filter-bar" role="tablist" aria-label="Filtruj kategorie wpisów">
        <button
          v-for="category in categories"
          :key="category"
          type="button"
          role="tab"
          :aria-selected="activeCategory === category"
          class="filter-pill"
          :class="{ 'is-active': activeCategory === category }"
          @click="activeCategory = category"
        >
          {{ category }}
        </button>
      </div>

      <div class="posts-grid">
        <article
          v-for="post in placeholderPosts.filter(
            (item) => activeCategory === 'Wszystkie' || item.category === activeCategory,
          )"
          :key="post.slug"
          class="surface-card post-card"
        >
          <span class="post-category">{{ post.category }}</span>
          <h2 class="post-title">{{ post.title }}</h2>
          <p class="post-excerpt">{{ post.excerpt }}</p>
          <RouterLink :to="`/nowosci/${post.slug}`" class="post-link">
            <span>Czytaj wpis</span>
            <PhArrowRight :size="16" weight="bold" aria-hidden="true" />
          </RouterLink>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-6);
}

.filter-pill {
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-surface);
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    border-color var(--transition-fast),
    color var(--transition-fast);
}

.filter-pill:hover {
  background-color: var(--color-surface-subtle);
  color: var(--color-text-primary);
}

.filter-pill.is-active {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-text-inverse);
}

.posts-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-5);
}

.post-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.post-category {
  align-self: flex-start;
  padding: 0.125rem var(--space-2);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface-subtle);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.post-title {
  margin-bottom: 0;
  font-size: 1.125rem;
}

.post-excerpt {
  margin-bottom: 0;
  font-size: 0.9375rem;
  color: var(--color-text-secondary);
  flex: 1;
}

.post-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-primary-hover);
}

@media (max-width: 900px) {
  .posts-grid {
    grid-template-columns: 1fr;
  }
}
</style>
