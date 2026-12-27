<script setup lang="ts">
import {
  PhArrowRight,
  PhCompassTool,
  PhCube,
  PhNewspaper,
  PhPrinter,
  PhUploadSimple,
} from '@phosphor-icons/vue'
import materialsJson from '@root/materials.json'
import pricingJson from '@/config/pricing.json'
import type { MaterialsCatalog, PricingConfig } from '@/types/pricing'

const pricing = pricingJson as PricingConfig
const materials = materialsJson as MaterialsCatalog
const materialList = Object.entries(materials).map(([id, config]) => ({ id, ...config }))

const processSteps = [
  {
    step: '01',
    title: 'Wgraj plik lub opisz detal',
    description:
      'Prześlij gotowy plik .stl / .obj lub wyślij szkic, wymiary bądź zdjęcie części do odtworzenia.',
  },
  {
    step: '02',
    title: 'Sprawdź wycenę i parametry',
    description:
      'Dla plików 3D otrzymasz kalkulację w czasie rzeczywistym, a dla projektów CAD – przejrzyste widełki cenowe.',
  },
  {
    step: '03',
    title: 'Potwierdź mailowo i odbierz wydruk',
    description:
      'Bez zakładania konta. Wszelkie ustalenia i potwierdzenie zamówienia trafiają prosto na Twój e-mail.',
  },
]
</script>

<template>
  <div class="home-view">
    <section class="page-section hero-section">
      <div class="container">
        <div class="page-header">
          <span class="page-eyebrow">
            <PhCube :size="16" weight="duotone" aria-hidden="true" />
            <span>Druk 3D FDM · Modelowanie CAD · Inżynieria odwrotna</span>
          </span>
          <h1 class="page-title">Wybierz ścieżkę realizacji swojego wydruku 3D</h1>
          <p class="page-subtitle">
            Masz gotowy model 3D czy dopiero pomysł, szkic albo uszkodzoną część do odtworzenia?
            Wybierz odpowiednią ścieżkę i przejdź do wyceny bez rejestracji konta.
          </p>
        </div>

        <div class="paths-grid">
          <article class="surface-card path-card path-card-primary">
            <div class="path-icon">
              <PhUploadSimple :size="26" weight="duotone" aria-hidden="true" />
            </div>
            <h2 class="path-title">Mam gotowy plik 3D</h2>
            <p class="path-desc">
              Wgraj plik <code>.stl</code> lub <code>.obj</code>, sprawdź podgląd 3D na stole
              roboczym, dobierz materiał i zobacz cenę na żywo.
            </p>
            <RouterLink to="/wycena-stl" class="btn btn-primary">
              <span>Przejdź do wyceny STL</span>
              <PhArrowRight :size="16" weight="bold" aria-hidden="true" />
            </RouterLink>
          </article>

          <article class="surface-card path-card">
            <div class="path-icon">
              <PhCompassTool :size="26" weight="duotone" aria-hidden="true" />
            </div>
            <h2 class="path-title">Chcę zlecić projekt + druk</h2>
            <p class="path-desc">
              Prześlij wymiary, szkic, dokumentację techniczną lub zgłoś fizyczną część do
              odwzorowania (inżynieria odwrotna).
            </p>
            <RouterLink to="/projektowanie" class="btn btn-secondary">
              <span>Opisz projekt CAD</span>
              <PhArrowRight :size="16" weight="bold" aria-hidden="true" />
            </RouterLink>
          </article>
        </div>
      </div>
    </section>

    <section class="page-section section-muted">
      <div class="container">
        <h2 class="section-heading">Jak przebiega realizacja?</h2>
        <div class="steps-grid">
          <article v-for="item in processSteps" :key="item.step" class="surface-card step-card">
            <span class="step-badge">{{ item.step }}</span>
            <h3 class="step-title">{{ item.title }}</h3>
            <p class="step-desc">{{ item.description }}</p>
          </article>
        </div>
      </div>
    </section>

    <section class="page-section">
      <div class="container">
        <div class="section-header-row">
          <div>
            <h2 class="section-heading">Wyróżnione realizacje i nowości</h2>
            <p class="section-subtext">
              Szkielet sekcji dla 3 najnowszych wpisów Markdown z modułu Nowości.
            </p>
          </div>
          <RouterLink to="/nowosci" class="btn btn-ghost">
            <PhNewspaper :size="18" weight="duotone" aria-hidden="true" />
            <span>Wszystkie wpisy</span>
          </RouterLink>
        </div>

        <div class="news-placeholder-grid">
          <article v-for="n in 3" :key="n" class="skeleton-zone news-skeleton-card">
            <p class="skeleton-title">Wpis realizacyjny #{{ n }}</p>
            <p class="skeleton-copy">
              Miejsce na miniaturę WebP, kategorię oraz skrót wpisu z plików Markdown.
            </p>
            <RouterLink :to="`/nowosci/przykladowa-realizacja-${n}`" class="skeleton-link">
              Podgląd trasy <code>/nowosci/przykladowa-realizacja-{{ n }}</code> →
            </RouterLink>
          </article>
        </div>
      </div>
    </section>

    <section class="page-section section-muted">
      <div class="container">
        <div class="surface-card hardware-card">
          <div class="hardware-info">
            <span class="page-eyebrow">
              <PhPrinter :size="16" weight="duotone" aria-hidden="true" />
              <span>Park maszynowy i materiały</span>
            </span>
            <h2 class="section-heading">
              {{ pricing.hardwareLimits.printerModel }} ({{ pricing.hardwareLimits.technology }})
            </h2>
            <p class="section-subtext">
              Pole robocze:
              <strong>
                {{ pricing.hardwareLimits.buildVolumeMm.x }} ×
                {{ pricing.hardwareLimits.buildVolumeMm.y }} ×
                {{ pricing.hardwareLimits.buildVolumeMm.z }} mm
              </strong>
              · Dysza {{ pricing.hardwareLimits.nozzleDiameterMm }} mm · Firmware
              {{ pricing.hardwareLimits.firmware }}
            </p>
          </div>

          <ul class="materials-chips" aria-label="Dostępne materiały">
            <li v-for="material in materialList" :key="material.id" class="material-chip">
              <strong>{{ material.name }}</strong>
              <span>{{ material.pricePerKg }} {{ pricing.currency }}/kg</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.section-muted {
  background-color: var(--color-surface-subtle);
  border-block: 1px solid var(--color-border);
}

.paths-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-6);
}

.path-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
}

.path-card-primary {
  border-color: var(--color-primary-border);
}

.path-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md);
  background-color: var(--color-primary-soft);
  color: var(--color-primary);
}

.path-title {
  margin-bottom: 0;
  font-size: 1.375rem;
}

.path-desc {
  margin-bottom: 0;
  color: var(--color-text-secondary);
  flex: 1;
}

.section-heading {
  margin-bottom: var(--space-2);
  font-size: 1.5rem;
  letter-spacing: -0.015em;
}

.section-subtext {
  margin-bottom: 0;
  color: var(--color-text-secondary);
}

.section-header-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin-bottom: var(--space-6);
}

.steps-grid,
.news-placeholder-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-5);
  margin-top: var(--space-6);
}

.news-placeholder-grid {
  margin-top: 0;
}

.step-badge {
  display: inline-block;
  margin-bottom: var(--space-3);
  font-family: var(--font-mono);
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-primary);
}

.step-title {
  margin-bottom: var(--space-2);
  font-size: 1.0625rem;
}

.step-desc {
  margin-bottom: 0;
  font-size: 0.9375rem;
  color: var(--color-text-secondary);
}

.news-skeleton-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.skeleton-title {
  margin: 0;
  font-weight: 600;
  color: var(--color-text-primary);
}

.skeleton-copy {
  margin: 0;
  font-size: 0.9375rem;
  flex: 1;
}

.skeleton-link {
  margin-top: var(--space-2);
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-primary-hover);
}

.hardware-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.materials-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  list-style: none;
  margin: 0;
  padding: 0;
}

.material-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
  font-size: 0.875rem;
}

.material-chip span {
  color: var(--color-text-muted);
}

@media (max-width: 900px) {
  .paths-grid,
  .steps-grid,
  .news-placeholder-grid {
    grid-template-columns: 1fr;
  }
}
</style>
