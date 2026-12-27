<script setup lang="ts">
import { computed } from 'vue'
import { SwitchRoot, SwitchThumb } from 'reka-ui'
import {
  PhCheck,
  PhGridNine,
  PhMinus,
  PhPalette,
  PhPlus,
  PhSlidersHorizontal,
  PhStack,
  PhTag,
  PhWrench,
} from '@phosphor-icons/vue'
import type {
  InfillOption,
  LayerHeightOption,
  MaterialColor,
  MaterialWithId,
  PrintQuoteOptions,
  QuantityDiscount,
} from '@/types/pricing'

const props = defineProps<{
  materials: MaterialWithId[]
  layerHeights: LayerHeightOption[]
  infillOptions: InfillOption[]
  quantityDiscounts: QuantityDiscount[]
  maxQuantity: number
  supportRemovalFee: number
  currency: string
  modelValue: PrintQuoteOptions
}>()

const emit = defineEmits<{
  'update:modelValue': [value: PrintQuoteOptions]
}>()

const selectedMaterial = computed<MaterialWithId | undefined>(
  () => props.materials.find((item) => item.id === props.modelValue.materialId) ?? props.materials[0],
)

const selectedColor = computed<MaterialColor | undefined>(() => {
  const mat = selectedMaterial.value
  if (!mat) return undefined
  return (
    mat.colors.find((c) => c.id === props.modelValue.colorId) ??
    mat.colors.find((c) => c.available) ??
    mat.colors[0]
  )
})

const selectedLayerHeight = computed<LayerHeightOption | undefined>(() =>
  props.layerHeights.find((item) => item.id === props.modelValue.layerHeightId),
)

const selectedInfill = computed<InfillOption | undefined>(() =>
  props.infillOptions.find((item) => item.id === props.modelValue.infillId),
)

const discountTiers = computed(() =>
  props.quantityDiscounts.filter((tier) => tier.discountPercent > 0),
)

const activeDiscountTier = computed(() => {
  const qty = props.modelValue.quantity
  return props.quantityDiscounts.find(
    (tier) => qty >= tier.minQty && (tier.maxQty === null || qty <= tier.maxQty),
  )
})

const nextDiscountTier = computed(() => {
  const qty = props.modelValue.quantity
  return discountTiers.value.find((tier) => tier.minQty > qty) ?? null
})

function patchOptions(patch: Partial<PrintQuoteOptions>): void {
  emit('update:modelValue', {
    ...props.modelValue,
    ...patch,
  })
}

function selectMaterial(materialId: string): void {
  const mat = props.materials.find((item) => item.id === materialId)
  if (!mat) return

  const keepColor = mat.colors.find((c) => c.id === props.modelValue.colorId)
  const fallbackColor = mat.colors.find((c) => c.available) ?? mat.colors[0]

  patchOptions({
    materialId,
    colorId: keepColor?.id ?? fallbackColor?.id,
  })
}

function selectColor(colorId: string): void {
  patchOptions({ colorId })
}

function selectLayerHeight(layerHeightId: string): void {
  patchOptions({ layerHeightId })
}

function selectInfill(infillId: string): void {
  patchOptions({ infillId })
}

function updateSupports(checked: boolean): void {
  patchOptions({ needsSupports: checked })
}

function setQuantity(nextQty: number): void {
  const clamped = Math.min(props.maxQuantity, Math.max(1, Math.round(nextQty)))
  patchOptions({ quantity: clamped })
}

function handleQuantityInput(event: Event): void {
  const target = event.target as HTMLInputElement
  const parsed = Number.parseInt(target.value, 10)
  if (Number.isNaN(parsed)) return
  setQuantity(parsed)
}

function handleQuantityBlur(event: Event): void {
  const target = event.target as HTMLInputElement
  const parsed = Number.parseInt(target.value, 10)
  const safeValue = Number.isNaN(parsed)
    ? 1
    : Math.min(props.maxQuantity, Math.max(1, Math.round(parsed)))
  target.value = String(safeValue)
  if (safeValue !== props.modelValue.quantity) {
    patchOptions({ quantity: safeValue })
  }
}

function shortLayerName(label: string): string {
  const match = label.match(/\(([^)]+)\)/)
  return match?.[1] ?? label
}

function shortInfillName(label: string): string {
  const match = label.match(/\(([^)]+)\)/)
  return match?.[1] ?? label
}
</script>

<template>
  <div class="surface-card configurator-card">
    <div class="configurator-header">
      <h2 class="card-heading">
        <PhSlidersHorizontal :size="20" weight="duotone" aria-hidden="true" />
        <span>Parametry wydruku</span>
      </h2>
      <span class="config-step-hint">Na żywo</span>
    </div>

    <!-- 1. Material -->
    <div class="config-section">
      <div class="section-label-row">
        <span class="section-label">Materiał</span>
        <span v-if="selectedMaterial" class="section-meta">
          {{ selectedMaterial.pricePerKg }} {{ currency }}/kg · {{ selectedMaterial.density }} g/cm³
        </span>
      </div>

      <div class="material-grid" role="radiogroup" aria-label="Wybór materiału">
        <button
          v-for="mat in materials"
          :key="mat.id"
          type="button"
          role="radio"
          :aria-checked="modelValue.materialId === mat.id"
          class="material-btn"
          :class="{ 'is-active': modelValue.materialId === mat.id }"
          @click="selectMaterial(mat.id)"
        >
          <span class="material-btn-name">{{ mat.name }}</span>
          <span class="material-btn-price">{{ mat.pricePerKg }} {{ currency }}/kg</span>
        </button>
      </div>

      <p v-if="selectedMaterial" class="section-description">
        {{ selectedMaterial.description }}
      </p>
    </div>

    <!-- 2. Filament Color -->
    <div v-if="selectedMaterial" class="config-section">
      <div class="section-label-row">
        <span class="section-label">
          <PhPalette :size="15" weight="duotone" aria-hidden="true" />
          <span>Kolor filamentu</span>
        </span>
        <strong class="section-value">
          {{ selectedColor?.name }}
          <span v-if="selectedColor && !selectedColor.available" class="unavailable-tag">
            (na zamówienie)
          </span>
        </strong>
      </div>

      <div class="color-swatches" role="radiogroup" aria-label="Wybór koloru filamentu">
        <button
          v-for="color in selectedMaterial.colors"
          :key="color.id"
          type="button"
          role="radio"
          :aria-checked="selectedColor?.id === color.id"
          class="color-swatch-btn"
          :class="{
            'is-active': selectedColor?.id === color.id,
            'is-unavailable': !color.available,
          }"
          :title="color.available ? color.name : `${color.name} (tymczasowo niedostępny)`"
          @click="selectColor(color.id)"
        >
          <span class="swatch-dot" :style="{ backgroundColor: color.hex }">
            <PhCheck
              v-if="selectedColor?.id === color.id"
              :size="9"
              weight="bold"
              class="swatch-check"
              aria-hidden="true"
            />
          </span>
          <span class="swatch-name">{{ color.name }}</span>
        </button>
      </div>
    </div>

    <!-- 3. Layer Height -->
    <div class="config-section">
      <div class="section-label-row">
        <span class="section-label">
          <PhStack :size="15" weight="duotone" aria-hidden="true" />
          <span>Wysokość warstwy</span>
        </span>
        <span v-if="selectedLayerHeight" class="section-meta">
          czas ×{{ selectedLayerHeight.timeMultiplier.toFixed(2) }}
        </span>
      </div>

      <div class="option-cards-3" role="radiogroup" aria-label="Wybór wysokości warstwy">
        <button
          v-for="layer in layerHeights"
          :key="layer.id"
          type="button"
          role="radio"
          :aria-checked="modelValue.layerHeightId === layer.id"
          class="option-card"
          :class="{ 'is-active': modelValue.layerHeightId === layer.id }"
          @click="selectLayerHeight(layer.id)"
        >
          <strong class="option-card-value">{{ layer.valueMm.toFixed(2) }} mm</strong>
          <span class="option-card-sub">{{ shortLayerName(layer.label) }}</span>
        </button>
      </div>

      <p v-if="selectedLayerHeight" class="section-description">
        {{ selectedLayerHeight.description }}
      </p>
    </div>

    <!-- 4. Infill -->
    <div class="config-section">
      <div class="section-label-row">
        <span class="section-label">
          <PhGridNine :size="15" weight="duotone" aria-hidden="true" />
          <span>Wypełnienie (Infill)</span>
        </span>
      </div>

      <div class="option-cards-3" role="radiogroup" aria-label="Wybór wypełnienia">
        <button
          v-for="infill in infillOptions"
          :key="infill.id"
          type="button"
          role="radio"
          :aria-checked="modelValue.infillId === infill.id"
          class="option-card"
          :class="{ 'is-active': modelValue.infillId === infill.id }"
          @click="selectInfill(infill.id)"
        >
          <strong class="option-card-value">{{ infill.percent }}%</strong>
          <span class="option-card-sub">{{ shortInfillName(infill.label) }}</span>
          <span class="infill-bar" aria-hidden="true">
            <span class="infill-bar-fill" :style="{ width: `${infill.percent}%` }" />
          </span>
        </button>
      </div>

      <p v-if="selectedInfill" class="section-description">
        {{ selectedInfill.description }}
      </p>
    </div>

    <!-- 5. Supports Toggle -->
    <div class="config-section">
      <div class="supports-row">
        <div class="supports-copy">
          <label for="supports-switch" class="supports-title">
            <PhWrench :size="15" weight="duotone" aria-hidden="true" />
            <span>Podpory druku (Supports)</span>
          </label>
          <p class="supports-hint">
            Dla elementów z nawisami powyżej 45° (+15% filamentu, +{{ supportRemovalFee }}
            {{ currency }}/szt. usunięcie).
          </p>
        </div>

        <SwitchRoot
          id="supports-switch"
          :model-value="Boolean(modelValue.needsSupports)"
          class="switch-root"
          aria-label="Włącz lub wyłącz podpory druku"
          @update:model-value="(val) => updateSupports(Boolean(val))"
        >
          <SwitchThumb class="switch-thumb" />
        </SwitchRoot>
      </div>
    </div>

    <!-- 6. Quantity & Bulk Discounts -->
    <div class="config-section config-section-last">
      <div class="section-label-row">
        <label for="quantity-input" class="section-label">Liczba sztuk</label>
        <span class="section-meta">maks. {{ maxQuantity }} szt.</span>
      </div>

      <div class="quantity-row">
        <div class="stepper">
          <button
            type="button"
            class="stepper-btn"
            :disabled="modelValue.quantity <= 1"
            aria-label="Zmniejsz liczbę sztuk"
            @click="setQuantity(modelValue.quantity - 1)"
          >
            <PhMinus :size="15" weight="bold" aria-hidden="true" />
          </button>
          <input
            id="quantity-input"
            type="number"
            class="stepper-input"
            :min="1"
            :max="maxQuantity"
            :value="modelValue.quantity"
            inputmode="numeric"
            @input="handleQuantityInput"
            @blur="handleQuantityBlur"
          />
          <button
            type="button"
            class="stepper-btn"
            :disabled="modelValue.quantity >= maxQuantity"
            aria-label="Zwiększ liczbę sztuk"
            @click="setQuantity(modelValue.quantity + 1)"
          >
            <PhPlus :size="15" weight="bold" aria-hidden="true" />
          </button>
        </div>

        <div class="discount-pills" aria-label="Progi rabatowe">
          <button
            v-for="tier in discountTiers"
            :key="tier.minQty"
            type="button"
            class="discount-pill"
            :class="{
              'is-active': activeDiscountTier?.minQty === tier.minQty,
            }"
            :title="`Ustaw ${tier.minQty} szt. (rabat -${tier.discountPercent}%)`"
            @click="setQuantity(tier.minQty)"
          >
            <span>{{ tier.minQty }}+</span>
            <strong>-{{ tier.discountPercent }}%</strong>
          </button>
        </div>
      </div>

      <p class="discount-hint">
        <PhTag :size="14" weight="duotone" aria-hidden="true" />
        <template v-if="activeDiscountTier && activeDiscountTier.discountPercent > 0">
          <span>
            Aktywny rabat ilościowy:
            <strong class="discount-active-text">-{{ activeDiscountTier.discountPercent }}%</strong>
            <template v-if="nextDiscountTier">
              (jeszcze {{ nextDiscountTier.minQty - modelValue.quantity }} szt. do -{{
                nextDiscountTier.discountPercent
              }}%)
            </template>
          </span>
        </template>
        <template v-else-if="nextDiscountTier">
          <span>
            Dodaj jeszcze {{ nextDiscountTier.minQty - modelValue.quantity }} szt., aby uzyskać
            rabat <strong>-{{ nextDiscountTier.discountPercent }}%</strong>.
          </span>
        </template>
      </p>
    </div>
  </div>
</template>

<style scoped>
.configurator-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.configurator-header {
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

.config-step-hint {
  padding: 0.15rem 0.55rem;
  border-radius: var(--radius-full);
  background-color: var(--color-primary-soft);
  border: 1px solid var(--color-primary-border);
  color: var(--color-primary-hover);
  font-size: 0.72rem;
  font-weight: 700;
}

.config-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.config-section-last {
  padding-bottom: 0;
  border-bottom: none;
}

.section-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.section-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.section-meta {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--color-text-muted);
}

.section-value {
  font-size: 0.8rem;
  color: var(--color-text-primary);
}

.unavailable-tag {
  font-weight: 500;
  color: var(--color-warning-text);
}

.section-description {
  margin: 0.15rem 0 0;
  font-size: 0.8rem;
  line-height: 1.45;
  color: var(--color-text-secondary);
}

/* Material selection */
.material-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  gap: var(--space-2);
}

.material-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.1rem;
  padding: 0.48rem 0.65rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-surface);
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--transition-fast),
    background-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.material-btn:hover {
  border-color: var(--color-text-muted);
}

.material-btn.is-active {
  border-color: var(--color-primary);
  background-color: var(--color-primary-soft);
  box-shadow: 0 0 0 2px rgb(234 88 12 / 0.14);
}

.material-btn-name {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.material-btn.is-active .material-btn-name {
  color: var(--color-primary-hover);
}

.material-btn-price {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

/* Color swatches */
.color-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.color-swatch-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.34rem 0.62rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 0.78rem;
  font-weight: 500;
  cursor: pointer;
  transition:
    border-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.color-swatch-btn:hover {
  border-color: var(--color-text-muted);
}

.color-swatch-btn.is-active {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px rgb(234 88 12 / 0.18);
  font-weight: 600;
}

.color-swatch-btn.is-unavailable {
  opacity: 0.68;
  border-style: dashed;
}

.swatch-dot {
  display: grid;
  place-items: center;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 1px solid rgb(15 23 42 / 0.28);
  flex-shrink: 0;
}

.swatch-check {
  color: #ffffff;
  filter: drop-shadow(0 0 1.5px rgb(15 23 42 / 0.9));
}

.swatch-name {
  line-height: 1.2;
}

/* 3-column option cards (layer height & infill) */
.option-cards-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-2);
}

.option-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.55rem 0.45rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-surface);
  text-align: center;
  cursor: pointer;
  transition:
    border-color var(--transition-fast),
    background-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.option-card:hover {
  border-color: var(--color-text-muted);
}

.option-card.is-active {
  border-color: var(--color-primary);
  background-color: var(--color-primary-soft);
  box-shadow: 0 0 0 2px rgb(234 88 12 / 0.14);
}

.option-card-value {
  font-family: var(--font-mono);
  font-size: 0.875rem;
  color: var(--color-text-primary);
}

.option-card.is-active .option-card-value {
  color: var(--color-primary-hover);
}

.option-card-sub {
  font-size: 0.72rem;
  color: var(--color-text-secondary);
  line-height: 1.2;
}

.infill-bar {
  width: 100%;
  height: 4px;
  margin-top: 0.25rem;
  border-radius: var(--radius-full);
  background-color: var(--color-border);
  overflow: hidden;
}

.infill-bar-fill {
  display: block;
  height: 100%;
  background-color: var(--color-text-muted);
  border-radius: var(--radius-full);
}

.option-card.is-active .infill-bar-fill {
  background-color: var(--color-primary);
}

/* Supports switch */
.supports-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.supports-copy {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.supports-title {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--color-text-primary);
  cursor: pointer;
}

.supports-hint {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: var(--color-text-muted);
}

.switch-root {
  position: relative;
  flex-shrink: 0;
  width: 44px;
  height: 24px;
  padding: 2px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  background-color: var(--color-border);
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    border-color var(--transition-fast);
}

.switch-root[data-state='checked'] {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

.switch-thumb {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background-color: #ffffff;
  box-shadow: var(--shadow-sm);
  transition: transform var(--transition-fast);
  transform: translateX(0);
}

.switch-root[data-state='checked'] .switch-thumb {
  transform: translateX(20px);
}

/* Quantity stepper & discount pills */
.quantity-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background-color: var(--color-surface);
  overflow: hidden;
}

.stepper-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  background-color: transparent;
  color: var(--color-text-primary);
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.stepper-btn:hover:not(:disabled) {
  background-color: var(--color-surface-subtle);
}

.stepper-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.stepper-input {
  width: 54px;
  height: 36px;
  border: none;
  border-inline: 1px solid var(--color-border);
  text-align: center;
  font-family: var(--font-mono);
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--color-text-primary);
  background-color: var(--color-surface);
  appearance: textfield;
}

.stepper-input::-webkit-outer-spin-button,
.stepper-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.discount-pills {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.discount-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.32rem 0.55rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-surface-subtle);
  color: var(--color-text-secondary);
  font-size: 0.74rem;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    border-color var(--transition-fast),
    color var(--transition-fast);
}

.discount-pill:hover {
  border-color: var(--color-text-muted);
  color: var(--color-text-primary);
}

.discount-pill.is-active {
  background-color: #f0fdf4;
  border-color: rgb(22 163 74 / 0.45);
  color: #15803d;
}

.discount-hint {
  margin: 0.15rem 0 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.discount-active-text {
  color: #15803d;
}
</style>
