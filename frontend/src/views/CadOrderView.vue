<script setup lang="ts">
import { PhCompassTool, PhPaperclip, PhWrench } from '@phosphor-icons/vue'
import pricingJson from '@/config/pricing.json'
import type { PricingConfig } from '@/types/pricing'

const pricing = pricingJson as PricingConfig
</script>

<template>
  <section class="page-section">
    <div class="container">
      <header class="page-header">
        <span class="page-eyebrow">
          <PhCompassTool :size="16" weight="duotone" aria-hidden="true" />
          <span>Ścieżka B · Projekt CAD + Druk na życzenie</span>
        </span>
        <h1 class="page-title">Projektowanie CAD i rekonstrukcja części</h1>
        <p class="page-subtitle">
          Opisz potrzebny detal, podaj wymiary i środowisko pracy, załącz szkice lub zgłoś fizyczną
          część do odwzorowania.
        </p>
      </header>

      <div class="cad-layout">
        <div class="cad-main">
          <div class="surface-card">
            <h2 class="card-heading">Specyfikacja projektu</h2>
            <div class="skeleton-zone">
              <p>
                Placeholder formularza: kategoria elementu, środowisko pracy (wewnątrz/zewnątrz,
                temperatura, obciążenia), kluczowe wymiary oraz opcja
                <em>„Mam fizyczną część do odwzorowania”</em>.
              </p>
            </div>
          </div>

          <div class="surface-card">
            <h2 class="card-heading">
              <PhPaperclip :size="20" weight="duotone" aria-hidden="true" />
              <span>Załączniki referencyjne</span>
            </h2>
            <div class="skeleton-zone">
              <p>Placeholder uploadu: szkice JPG/PNG, rysunki PDF (max 3 pliki, łącznie do 15 MB).</p>
            </div>
          </div>

          <div class="surface-card">
            <h2 class="card-heading">Dane kontaktowe i wysyłka zapytania</h2>
            <div class="skeleton-zone">
              <p>Placeholder na e-mail klienta, opcjonalny telefon, zgodę RODO i przycisk wysyłki.</p>
            </div>
          </div>
        </div>

        <aside class="cad-sidebar">
          <div class="surface-card">
            <h2 class="card-heading">
              <PhWrench :size="20" weight="duotone" aria-hidden="true" />
              <span>Orientacyjne poziomy złożoności</span>
            </h2>
            <ul class="tiers-list">
              <li v-for="tier in pricing.cadDesignTiers" :key="tier.id" class="tier-item">
                <div class="tier-header">
                  <strong>{{ tier.label }}</strong>
                  <span class="tier-price">
                    {{ tier.priceRangePln.min }}–{{ tier.priceRangePln.max }} {{ pricing.currency }}
                  </span>
                </div>
                <p class="tier-desc">{{ tier.description }}</p>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  </section>
</template>

<style scoped>
.cad-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(300px, 1fr);
  gap: var(--space-6);
  align-items: start;
}

.cad-main {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.card-heading {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  font-size: 1.125rem;
}

.tiers-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  list-style: none;
  margin: 0;
  padding: 0;
}

.tier-item {
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
}

.tier-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  margin-bottom: var(--space-1);
}

.tier-price {
  white-space: nowrap;
  font-family: var(--font-mono);
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-primary-hover);
}

.tier-desc {
  margin-bottom: 0;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
}

@media (max-width: 960px) {
  .cad-layout {
    grid-template-columns: 1fr;
  }
}
</style>
