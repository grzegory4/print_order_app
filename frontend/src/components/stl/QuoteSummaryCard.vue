<script setup lang="ts">
import { computed } from 'vue'
import {
  PhCalculator,
  PhClock,
  PhInfo,
  PhScales,
  PhTag,
  PhWarning,
  PhWarningCircle,
} from '@phosphor-icons/vue'
import type { PrintQuoteResult } from '@/types/pricing'

const props = defineProps<{
  quote: PrintQuoteResult | null
  minOrderPrice: number
  vatRate: number
  currency: string
  configPreviewSummary: string
}>()

const vatPercent = computed(() => Math.round(props.vatRate * 100))

const configurationWarnings = computed(() => {
  if (!props.quote) return []
  return props.quote.warnings.filter(
    (w) => w.code === 'COLOR_UNAVAILABLE' || w.code === 'OPEN_FRAME_ENCLOSURE_RISK',
  )
})

const effectiveUnitGross = computed(() => {
  if (!props.quote || props.quote.quantity <= 0) return 0
  return props.quote.breakdown.totalGross / props.quote.quantity
})

const minOrderTopUp = computed(() => {
  if (!props.quote || !props.quote.breakdown.minOrderApplied) return 0
  const discounted =
    props.quote.breakdown.subtotalBeforeDiscount - props.quote.breakdown.discountAmount
  return Math.max(0, props.quote.breakdown.totalGross - discounted)
})

function formatCurrency(value: number): string {
  return `${new Intl.NumberFormat('pl-PL', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} ${props.currency}`
}

function formatNumber(value: number, maxFractionDigits = 1): string {
  return new Intl.NumberFormat('pl-PL', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value)
}

function formatDurationHours(hours: number): string {
  const totalMinutes = Math.max(1, Math.round(hours * 60))
  const wholeHours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  if (wholeHours === 0) return `${mins} min`
  if (mins === 0) return `${wholeHours} h`
  return `${wholeHours} h ${mins} min`
}
</script>

<template>
  <div class="surface-card quote-card" :class="{ 'has-quote': Boolean(quote) }">
    <div class="quote-header">
      <h2 class="card-heading">
        <PhCalculator :size="20" weight="duotone" aria-hidden="true" />
        <span>Kalkulator wyceny na żywo</span>
      </h2>
      <span v-if="quote && quote.breakdown.discountPercent > 0" class="discount-badge">
        <PhTag :size="13" weight="fill" aria-hidden="true" />
        <span>-{{ quote.breakdown.discountPercent }}%</span>
      </span>
    </div>

    <template v-if="quote">
      <!-- Non-printable blocker banner -->
      <div v-if="!quote.canBePrintedDirectly" class="blocker-alert" role="alert">
        <PhWarningCircle :size="18" weight="fill" class="alert-icon" aria-hidden="true" />
        <div>
          <strong>Model przekracza pole robocze drukarki</strong>
          <p>
            Spróbuj obrócić detal o 90° w podglądzie 3D lub skonsultuj podział modelu w uwagach do
            zamówienia.
          </p>
        </div>
      </div>

      <!-- Hero total price -->
      <div class="price-hero">
        <div class="price-hero-top">
          <span class="price-label">Szacowana cena brutto</span>
          <span v-if="quote.quantity > 1" class="unit-price-chip">
            {{ formatCurrency(effectiveUnitGross) }} / szt.
          </span>
        </div>

        <div class="price-gross" aria-live="polite">
          {{ formatCurrency(quote.breakdown.totalGross) }}
        </div>

        <div class="price-tax-row">
          <span>Netto: {{ formatCurrency(quote.breakdown.totalNet) }}</span>
          <span aria-hidden="true">·</span>
          <span>VAT {{ vatPercent }}%: {{ formatCurrency(quote.breakdown.vatAmount) }}</span>
        </div>

        <div v-if="quote.breakdown.minOrderApplied" class="min-order-note">
          <PhInfo :size="14" weight="fill" aria-hidden="true" />
          <span>Zastosowano minimalną wartość zamówienia ({{ formatCurrency(minOrderPrice) }}).</span>
        </div>
      </div>

      <!-- Key production metrics -->
      <div class="estimates-grid">
        <div class="estimate-tile">
          <span class="estimate-label">
            <PhScales :size="15" weight="duotone" aria-hidden="true" />
            <span>Masa filamentu</span>
          </span>
          <strong class="estimate-value">
            {{ formatNumber(quote.totalFilamentWeightGrams, 1) }} g
          </strong>
          <span class="estimate-sub">
            <template v-if="quote.quantity > 1">
              {{ formatNumber(quote.filamentWeightGramsPerUnit, 1) }} g / szt.
            </template>
            <template v-else>
              {{ formatNumber(quote.effectiveFilamentVolumeCm3, 2) }} cm³ materiału
            </template>
          </span>
        </div>

        <div class="estimate-tile">
          <span class="estimate-label">
            <PhClock :size="15" weight="duotone" aria-hidden="true" />
            <span>Szacowany czas</span>
          </span>
          <strong class="estimate-value">
            {{ formatDurationHours(quote.totalEstimatedPrintTimeHours) }}
          </strong>
          <span class="estimate-sub">
            <template v-if="quote.quantity > 1">
              {{ formatDurationHours(quote.estimatedPrintTimeHoursPerUnit) }} / szt.
            </template>
            <template v-else>
              stawka {{ quote.machineHourRateUsed }} {{ currency }}/h
            </template>
          </span>
        </div>
      </div>

      <!-- Cost Breakdown -->
      <div class="breakdown-section">
        <h3 class="breakdown-heading">
          Rozbicie kosztów
          <span v-if="quote.quantity > 1" class="breakdown-qty-tag">
            ({{ quote.quantity }} szt.)
          </span>
        </h3>

        <dl class="breakdown-list">
          <div class="breakdown-row">
            <dt>
              <span>Materiał ({{ quote.material.name }})</span>
              <small>
                {{ formatNumber(quote.totalFilamentWeightGrams, 1) }} g ·
                {{ quote.material.pricePerKg }} {{ currency }}/kg
              </small>
            </dt>
            <dd>{{ formatCurrency(quote.breakdown.materialCostPerUnit * quote.quantity) }}</dd>
          </div>

          <div class="breakdown-row">
            <dt>
              <span>Praca maszyny</span>
              <small>
                {{ formatDurationHours(quote.totalEstimatedPrintTimeHours) }} ·
                {{ quote.machineHourRateUsed }} {{ currency }}/h
              </small>
            </dt>
            <dd>{{ formatCurrency(quote.breakdown.machineTimeCostPerUnit * quote.quantity) }}</dd>
          </div>

          <div class="breakdown-row">
            <dt>
              <span>Przygotowanie wydruku</span>
              <small>slicing, kalibracja i obsługa stołu</small>
            </dt>
            <dd>{{ formatCurrency(quote.breakdown.setupFeePerUnit * quote.quantity) }}</dd>
          </div>

          <div v-if="quote.needsSupports" class="breakdown-row">
            <dt>
              <span>Usunięcie podpór</span>
              <small>obróbka mechaniczna po druku</small>
            </dt>
            <dd>{{ formatCurrency(quote.breakdown.supportRemovalFeePerUnit * quote.quantity) }}</dd>
          </div>

          <div v-if="quote.breakdown.discountPercent > 0" class="breakdown-row row-discount">
            <dt>
              <span>Rabat ilościowy (-{{ quote.breakdown.discountPercent }}%)</span>
            </dt>
            <dd>-{{ formatCurrency(quote.breakdown.discountAmount) }}</dd>
          </div>

          <div v-if="quote.breakdown.minOrderApplied && minOrderTopUp > 0" class="breakdown-row">
            <dt>
              <span>Wyrównanie do kwoty minimalnej</span>
            </dt>
            <dd>+{{ formatCurrency(minOrderTopUp) }}</dd>
          </div>
        </dl>
      </div>

      <!-- Config-specific warnings (color availability, ASA open-frame) -->
      <ul v-if="configurationWarnings.length > 0" class="config-warnings">
        <li
          v-for="warning in configurationWarnings"
          :key="warning.code"
          class="config-warning-item"
          role="status"
        >
          <PhWarning :size="16" weight="fill" class="alert-icon" aria-hidden="true" />
          <span>{{ warning.message }}</span>
        </li>
      </ul>

      <p class="quote-footnote">
        Wycena szacunkowa wyliczana na żywo z geometrii modelu ({{
          quote.material.name
        }}, warstwa {{ quote.layerHeight.valueMm.toFixed(2) }} mm, wypełnienie
        {{ quote.infill.percent }}%).
      </p>
    </template>

    <!-- Empty state before uploading a 3D file -->
    <div v-else class="quote-empty">
      <p class="quote-empty-title">Oczekiwanie na model 3D</p>
      <p class="quote-empty-copy">
        Wgraj plik <code>.stl</code> lub <code>.obj</code> (albo użyj modelu przykładowego), aby
        natychmiast wyliczyć koszt materiału, czas druku i cenę brutto.
      </p>
      <div class="quote-empty-summary">
        <span>Wybrane parametry:</span>
        <strong>{{ configPreviewSummary }}</strong>
      </div>
      <p class="quote-empty-min">
        Minimalna wartość zamówienia: <strong>{{ formatCurrency(minOrderPrice) }}</strong> brutto.
      </p>
    </div>
  </div>
</template>

<style scoped>
.quote-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.quote-card.has-quote {
  border-color: var(--color-primary-border);
}

.quote-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.card-heading {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: 1.0625rem;
}

.discount-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.2rem 0.55rem;
  border-radius: var(--radius-full);
  background-color: #f0fdf4;
  border: 1px solid rgb(22 163 74 / 0.35);
  color: #15803d;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
}

/* Blocker alert */
.blocker-alert {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background-color: var(--color-error-bg);
  border: 1px solid rgb(185 28 28 / 0.25);
  color: var(--color-error-text);
  font-size: 0.82rem;
  line-height: 1.4;
}

.blocker-alert p {
  margin: 0.2rem 0 0;
}

.alert-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

/* Hero Price */
.price-hero {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: linear-gradient(135deg, #fff7ed 0%, #ffffff 70%);
  border: 1px solid var(--color-primary-border);
}

.price-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.price-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.unit-price-chip {
  padding: 0.14rem 0.5rem;
  border-radius: var(--radius-full);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border-strong);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-text-primary);
}

.price-gross {
  font-family: var(--font-mono);
  font-size: 1.85rem;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--color-text-primary);
}

.price-tax-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.min-order-note {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.25rem;
  padding: 0.3rem 0.55rem;
  border-radius: var(--radius-sm);
  background-color: var(--color-info-bg);
  color: var(--color-info-text);
  font-size: 0.74rem;
  font-weight: 500;
}

/* Estimates grid */
.estimates-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.estimate-tile {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
}

.estimate-label {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.estimate-value {
  font-family: var(--font-mono);
  font-size: 1rem;
  color: var(--color-text-primary);
}

.estimate-sub {
  font-size: 0.74rem;
  color: var(--color-text-secondary);
}

/* Breakdown list */
.breakdown-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.breakdown-heading {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.breakdown-qty-tag {
  font-weight: 500;
  color: var(--color-text-muted);
}

.breakdown-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.breakdown-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  padding-bottom: 0.45rem;
  border-bottom: 1px dashed var(--color-border);
  font-size: 0.82rem;
}

.breakdown-row:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.breakdown-row dt {
  display: flex;
  flex-direction: column;
  gap: 0.08rem;
  color: var(--color-text-secondary);
}

.breakdown-row dt small {
  font-size: 0.72rem;
  color: var(--color-text-muted);
}

.breakdown-row dd {
  margin: 0;
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--color-text-primary);
}

.row-discount dt,
.row-discount dd {
  color: #15803d;
  font-weight: 600;
}

/* Config warnings */
.config-warnings {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.config-warning-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background-color: var(--color-warning-bg);
  border: 1px solid rgb(180 83 9 / 0.24);
  color: var(--color-warning-text);
  font-size: 0.8rem;
  line-height: 1.4;
}

.quote-footnote {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--color-text-muted);
}

/* Empty state */
.quote-empty {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px dashed var(--color-border-strong);
}

.quote-empty-title {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.quote-empty-copy {
  margin: 0;
  font-size: 0.84rem;
  color: var(--color-text-secondary);
}

.quote-empty-summary {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: var(--space-3);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.quote-empty-summary strong {
  color: var(--color-text-primary);
  font-size: 0.82rem;
}

.quote-empty-min {
  margin: 0;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}
</style>
