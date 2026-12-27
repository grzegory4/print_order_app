<script setup lang="ts">
import { PhArrowLeft, PhArrowRight } from '@phosphor-icons/vue'

defineProps<{
  slug: string
}>()
</script>

<template>
  <section class="page-section">
    <div class="container article-container">
      <RouterLink to="/nowosci" class="back-link">
        <PhArrowLeft :size="16" weight="bold" aria-hidden="true" />
        <span>Powrót do listy nowości</span>
      </RouterLink>

      <header class="page-header">
        <span class="page-eyebrow">Podgląd wpisu · /nowosci/{{ slug }}</span>
        <h1 class="page-title">Szczegóły wpisu: {{ slug }}</h1>
        <p class="page-subtitle">
          Szkielet widoku pojedynczego artykułu lub realizacji ładowanej z pliku Markdown.
        </p>
      </header>

      <div class="article-sections">
        <div class="skeleton-zone">
          <h2>Treść wpisu (Markdown)</h2>
          <p>Miejsce na wyrenderowaną treść artykułu z pliku <code>.md</code>.</p>
        </div>

        <div class="skeleton-zone">
          <h2>Galeria zdjęć (WebP + Lightbox) i tabela parametrów wydruku</h2>
          <p>Miejsce na zdjęcia realizacji oraz parametry: materiał, warstwa, wypełnienie, czas.</p>
        </div>

        <div class="surface-card article-cta">
          <div>
            <h2>Potrzebujesz podobnego wydruku?</h2>
            <p>Wgraj własny plik 3D i sprawdź wycenę online lub zleć zaprojektowanie części.</p>
          </div>
          <RouterLink to="/wycena-stl" class="btn btn-primary">
            <span>Przejdź do wyceny STL</span>
            <PhArrowRight :size="16" weight="bold" aria-hidden="true" />
          </RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.article-container {
  max-width: 880px;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-5);
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.back-link:hover {
  color: var(--color-primary-hover);
}

.article-sections {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.article-sections h2 {
  margin-bottom: var(--space-2);
  font-size: 1.125rem;
  color: var(--color-text-primary);
}

.article-sections p:last-child {
  margin-bottom: 0;
}

.article-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-4);
}

.article-cta p {
  margin-bottom: 0;
  color: var(--color-text-secondary);
}
</style>
