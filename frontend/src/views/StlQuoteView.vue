<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import type { BufferGeometry } from 'three'
import {
  PhCheckCircle,
  PhCube,
  PhRuler,
  PhUploadSimple,
  PhWarning,
  PhWarningCircle,
} from '@phosphor-icons/vue'
import ModelDropzone, {
  type LoadedModelFileSummary,
} from '@/components/stl/ModelDropzone.vue'
import PrintConfigurator from '@/components/stl/PrintConfigurator.vue'
import QuoteSummaryCard from '@/components/stl/QuoteSummaryCard.vue'
import StlOrderForm from '@/components/stl/StlOrderForm.vue'
import StlViewer, { type ModelOrientationChangePayload } from '@/components/stl/StlViewer.vue'
import { meshParserClient, type ParsedModelResult } from '@/services/meshParserClient'
import { stlPricingService } from '@/services/stlPricingService'
import type {
  Dimensions3D,
  MaterialColor,
  PrintQuoteOptions,
  PrintQuoteResult,
  StlAnalysisResult,
} from '@/types/pricing'
import { createSampleBracketStlFile } from '@/utils/sampleModels'
import type { SupportedModelFormat } from '@/workers/meshParser.worker'

const pricingConfig = stlPricingService.getPricingConfig()
const limits = stlPricingService.getHardwareLimits()
const materials = stlPricingService.getMaterials()
const layerHeights = stlPricingService.getLayerHeights()
const infillOptions = stlPricingService.getInfillOptions()

const defaultMaterial = materials[0]
const defaultColor =
  defaultMaterial?.colors.find((color) => color.available) ?? defaultMaterial?.colors[0]
const defaultLayerHeight =
  layerHeights.find((option) => option.id === 'standard') ?? layerHeights[0]
const defaultInfill =
  infillOptions.find((option) => option.id === 'standard') ?? infillOptions[0]

const quoteOptions = ref<PrintQuoteOptions>({
  materialId: defaultMaterial?.id ?? 'pla',
  colorId: defaultColor?.id,
  layerHeightId: defaultLayerHeight?.id ?? 'standard',
  infillId: defaultInfill?.id ?? 'standard',
  quantity: 1,
  needsSupports: false,
})

const selectedMaterial = computed(
  () => materials.find((item) => item.id === quoteOptions.value.materialId) ?? materials[0],
)

const selectedColor = computed<MaterialColor | undefined>(() => {
  const mat = selectedMaterial.value
  if (!mat) return undefined
  return (
    mat.colors.find((color) => color.id === quoteOptions.value.colorId) ??
    mat.colors.find((color) => color.available) ??
    mat.colors[0]
  )
})

const selectedLayerHeight = computed(
  () => layerHeights.find((item) => item.id === quoteOptions.value.layerHeightId) ?? layerHeights[0],
)

const selectedInfill = computed(
  () => infillOptions.find((item) => item.id === quoteOptions.value.infillId) ?? infillOptions[0],
)

const configPreviewSummary = computed(() => {
  const parts = [
    selectedMaterial.value?.name ?? 'PLA',
    selectedColor.value?.name,
    selectedLayerHeight.value ? `${selectedLayerHeight.value.valueMm.toFixed(2)} mm` : null,
    selectedInfill.value ? `${selectedInfill.value.percent}%` : null,
    `${quoteOptions.value.quantity} szt.`,
    quoteOptions.value.needsSupports ? 'z podporami' : null,
  ].filter(Boolean)

  return parts.join(' · ')
})

// 3D model parsing & viewer state (geometry & File kept in shallowRef so internals are not proxied)
const activeFile = shallowRef<File | null>(null)
const activeGeometry = shallowRef<BufferGeometry | null>(null)
const activeSourceFormat = ref<SupportedModelFormat>('stl')
const rawAnalysis = ref<StlAnalysisResult | null>(null)
const parseDurationMs = ref(0)
const isParsing = ref(false)
const parseError = ref<string | null>(null)
const orientedDimensions = ref<Dimensions3D | null>(null)
const isModelRotated = ref(false)

let loadRequestToken = 0

const loadedFileSummary = computed<LoadedModelFileSummary | null>(() => {
  if (!rawAnalysis.value) return null
  return {
    name: rawAnalysis.value.fileName,
    sizeBytes: rawAnalysis.value.fileSizeBytes,
    triangleCount: rawAnalysis.value.triangleCount,
    parseDurationMs: parseDurationMs.value,
    format: activeSourceFormat.value,
  }
})

const effectiveAnalysis = computed<StlAnalysisResult | null>(() => {
  const base = rawAnalysis.value
  if (!base) return null

  const dims = orientedDimensions.value ?? base.dimensionsMm
  const fit = stlPricingService.evaluateBuildVolumeFit(dims)

  return {
    ...base,
    dimensionsMm: dims,
    fitsBuildVolume: fit.fitsBuildVolume,
    fitsAfterZRotation: fit.fitsAfterZRotation,
    buildVolumeOverflowMm: fit.buildVolumeOverflowMm,
    warnings: fit.warnings,
  }
})

const liveQuote = computed<PrintQuoteResult | null>(() => {
  const analysis = effectiveAnalysis.value
  if (!analysis) return null
  return stlPricingService.calculateQuoteFromAnalysis(analysis, quoteOptions.value)
})

const hasTightMargin = computed(
  () =>
    effectiveAnalysis.value?.warnings.some((warning) => warning.code === 'TIGHT_BED_MARGIN') ??
    false,
)

const axisUtilization = computed(() => {
  const dims = effectiveAnalysis.value?.dimensionsMm
  if (!dims) return []

  const build = limits.buildVolumeMm
  const safeMargin = limits.safeMarginMm

  const makeAxis = (
    axis: 'X' | 'Y' | 'Z',
    label: string,
    value: number,
    max: number,
    hasMargin: boolean,
  ) => {
    const percent = Math.round((value / max) * 100)
    const clampedPercent = Math.min(100, percent)
    const safeLimit = hasMargin ? max - 2 * safeMargin : max
    const status =
      value > max ? 'error' : value > safeLimit ? 'warning' : ('ok' as 'ok' | 'warning' | 'error')

    return { axis, label, value, max, percent, clampedPercent, status }
  }

  return [
    makeAxis('X', 'Szerokość stołu (X)', dims.x, build.x, true),
    makeAxis('Y', 'Głębokość stołu (Y)', dims.y, build.y, true),
    makeAxis('Z', 'Wysokość druku (Z)', dims.z, build.z, false),
  ]
})

function disposeActiveGeometry(): void {
  if (activeGeometry.value) {
    activeGeometry.value.dispose()
    activeGeometry.value = null
  }
}

function clearModel(): void {
  loadRequestToken += 1
  disposeActiveGeometry()
  activeFile.value = null
  rawAnalysis.value = null
  orientedDimensions.value = null
  isModelRotated.value = false
  parseError.value = null
  isParsing.value = false
}

async function handleFileSelected(file: File): Promise<void> {
  const currentToken = ++loadRequestToken
  parseError.value = null
  isParsing.value = true

  try {
    const result: ParsedModelResult = await meshParserClient.parseFile(file)

    if (currentToken !== loadRequestToken) {
      result.geometry.dispose()
      return
    }

    disposeActiveGeometry()
    activeFile.value = result.file
    activeSourceFormat.value = result.sourceFormat
    rawAnalysis.value = result.analysis
    parseDurationMs.value = result.parseDurationMs
    orientedDimensions.value = result.analysis.dimensionsMm
    isModelRotated.value = false
    activeGeometry.value = result.geometry
  } catch (error) {
    if (currentToken !== loadRequestToken) return
    parseError.value =
      error instanceof Error
        ? error.message
        : 'Nie udało się wczytać pliku 3D. Sprawdź, czy plik jest poprawny.'
  } finally {
    if (currentToken === loadRequestToken) {
      isParsing.value = false
    }
  }
}

function handleLoadSample(): void {
  const sampleFile = createSampleBracketStlFile()
  void handleFileSelected(sampleFile)
}

function handleOrientationChange(payload: ModelOrientationChangePayload): void {
  orientedDimensions.value = payload.dimensionsMm
  isModelRotated.value = payload.isRotatedFromDefault
}

function formatNumber(value: number, maxFractionDigits = 2): string {
  return new Intl.NumberFormat('pl-PL', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value)
}

onBeforeUnmount(() => {
  disposeActiveGeometry()
})
</script>

<template>
  <section class="page-section">
    <div class="container">
      <header class="page-header">
        <span class="page-eyebrow">
          <PhUploadSimple :size="16" weight="duotone" aria-hidden="true" />
          <span>Ścieżka A · Gotowy plik 3D</span>
        </span>
        <h1 class="page-title">Wycena druku z pliku STL / OBJ</h1>
        <p class="page-subtitle">
          Wgraj model (max {{ limits.maxFileSizeMb }} MB, formaty
          {{ limits.supportedFileExtensions.join(', ') }}), zweryfikuj wymiary względem stołu
          {{ limits.buildVolumeMm.x }} × {{ limits.buildVolumeMm.y }} ×
          {{ limits.buildVolumeMm.z }} mm i skonfiguruj parametry wydruku.
        </p>
      </header>

      <div class="quote-workspace">
        <div class="workspace-column">
          <ModelDropzone
            :max-file-size-mb="limits.maxFileSizeMb"
            :supported-extensions="limits.supportedFileExtensions"
            :is-parsing="isParsing"
            :error-message="parseError"
            :loaded-file="loadedFileSummary"
            @file-selected="handleFileSelected"
            @clear="clearModel"
            @load-sample="handleLoadSample"
          />

          <StlViewer
            :geometry="activeGeometry"
            :source-format="activeSourceFormat"
            :hardware-limits="limits"
            :filament-color="selectedColor?.hex ?? '#ea580c'"
            :filament-color-name="
              selectedMaterial && selectedColor
                ? `${selectedMaterial.name} · ${selectedColor.name}`
                : 'PLA'
            "
            :material-id="quoteOptions.materialId"
            :color-id="selectedColor?.id ?? ''"
            :fits-build-volume="effectiveAnalysis?.fitsBuildVolume ?? true"
            :has-tight-margin="hasTightMargin"
            :is-parsing="isParsing"
            @orientation-change="handleOrientationChange"
            @file-dropped="handleFileSelected"
          />

          <!-- Model Analytics Panel -->
          <div class="surface-card analytics-card">
            <div class="analytics-header">
              <h2 class="card-heading">
                <PhRuler :size="20" weight="duotone" aria-hidden="true" />
                <span>Panel analityczny modelu</span>
              </h2>
              <span v-if="isModelRotated" class="rotated-badge">Orientacja zmieniona (90°)</span>
            </div>

            <template v-if="effectiveAnalysis">
              <div class="metrics-grid">
                <div class="metric-box">
                  <span class="metric-label">Wymiary (X × Y × Z)</span>
                  <strong class="metric-value metric-mono">
                    {{ formatNumber(effectiveAnalysis.dimensionsMm.x, 1) }} ×
                    {{ formatNumber(effectiveAnalysis.dimensionsMm.y, 1) }} ×
                    {{ formatNumber(effectiveAnalysis.dimensionsMm.z, 1) }} mm
                  </strong>
                </div>

                <div class="metric-box">
                  <span class="metric-label">Objętość bryły</span>
                  <strong class="metric-value metric-mono">
                    {{ formatNumber(effectiveAnalysis.volumeCm3, 2) }} cm³
                  </strong>
                </div>

                <div class="metric-box">
                  <span class="metric-label">Pole powierzchni</span>
                  <strong class="metric-value metric-mono">
                    {{ formatNumber(effectiveAnalysis.surfaceAreaCm2, 1) }} cm²
                  </strong>
                </div>

                <div class="metric-box">
                  <span class="metric-label">Złożoność siatki</span>
                  <strong class="metric-value metric-mono">
                    {{ formatNumber(effectiveAnalysis.triangleCount, 0) }} trójk.
                  </strong>
                </div>
              </div>

              <!-- Build volume utilization bars -->
              <div class="utilization-block">
                <div class="utilization-title-row">
                  <span class="utilization-title">Wykorzystanie pola roboczego</span>
                  <span
                    class="fit-summary"
                    :class="effectiveAnalysis.fitsBuildVolume ? 'is-ok' : 'is-error'"
                  >
                    <PhCheckCircle
                      v-if="effectiveAnalysis.fitsBuildVolume"
                      :size="15"
                      weight="fill"
                      aria-hidden="true"
                    />
                    <PhWarningCircle v-else :size="15" weight="fill" aria-hidden="true" />
                    <span>
                      {{
                        effectiveAnalysis.fitsBuildVolume
                          ? 'Model mieści się na stole'
                          : 'Przekroczono pole robocze'
                      }}
                    </span>
                  </span>
                </div>

                <div class="axis-bars">
                  <div v-for="item in axisUtilization" :key="item.axis" class="axis-bar-row">
                    <div class="axis-bar-meta">
                      <span>{{ item.label }}</span>
                      <span class="axis-bar-values">
                        {{ formatNumber(item.value, 1) }} / {{ item.max }} mm ({{ item.percent }}%)
                      </span>
                    </div>
                    <div class="axis-track">
                      <div
                        class="axis-fill"
                        :class="`fill-${item.status}`"
                        :style="{ width: `${item.clampedPercent}%` }"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <!-- Warnings / Errors from geometry analysis -->
              <ul v-if="effectiveAnalysis.warnings.length > 0" class="warnings-list">
                <li
                  v-for="warning in effectiveAnalysis.warnings"
                  :key="warning.code"
                  class="warning-item"
                  :class="`warning-${warning.severity}`"
                  role="alert"
                >
                  <PhWarningCircle
                    v-if="warning.severity === 'error'"
                    :size="18"
                    weight="fill"
                    class="warning-icon"
                    aria-hidden="true"
                  />
                  <PhWarning
                    v-else
                    :size="18"
                    weight="fill"
                    class="warning-icon"
                    aria-hidden="true"
                  />
                  <span>{{ warning.message }}</span>
                </li>
              </ul>
            </template>

            <div v-else class="analytics-empty">
              <PhCube :size="22" weight="duotone" aria-hidden="true" />
              <p class="card-copy">
                Wgraj plik <code>.stl</code> lub <code>.obj</code> (albo załaduj model
                przykładowy), aby zobaczyć wymiary gabarytowe, objętość siatki i weryfikację pola
                roboczego.
              </p>
            </div>
          </div>
        </div>

        <aside class="workspace-sidebar">
          <PrintConfigurator
            v-model="quoteOptions"
            :materials="materials"
            :layer-heights="layerHeights"
            :infill-options="infillOptions"
            :quantity-discounts="pricingConfig.calculationEngine.quantityDiscounts"
            :max-quantity="limits.maxQuantityPerOrder"
            :support-removal-fee="pricingConfig.fees.supportRemovalFee"
            :currency="pricingConfig.currency"
          />

          <QuoteSummaryCard
            :quote="liveQuote"
            :min-order-price="pricingConfig.fees.minOrderPrice"
            :vat-rate="pricingConfig.vatRate"
            :currency="pricingConfig.currency"
            :config-preview-summary="configPreviewSummary"
          />

          <StlOrderForm
            :model-file="activeFile"
            :quote="liveQuote"
            :quote-options="quoteOptions"
            :is-model-rotated="isModelRotated"
            @reset-flow="clearModel"
          />
        </aside>
      </div>
    </div>
  </section>
</template>

<style scoped>
.quote-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(340px, 1fr);
  gap: var(--space-6);
  align-items: start;
}

.workspace-column,
.workspace-sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.card-heading {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  font-size: 1.0625rem;
}

.card-copy {
  margin-bottom: 0;
  font-size: 0.9375rem;
  color: var(--color-text-secondary);
}

/* Analytics card */
.analytics-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.analytics-header .card-heading {
  margin-bottom: 0;
}

.rotated-badge {
  padding: 0.18rem 0.55rem;
  border-radius: var(--radius-full);
  background-color: var(--color-info-bg);
  color: var(--color-info-text);
  font-size: 0.75rem;
  font-weight: 600;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-5);
}

.metric-box {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
}

.metric-label {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.metric-value {
  font-size: 0.95rem;
  color: var(--color-text-primary);
}

.metric-mono {
  font-family: var(--font-mono);
}

.utilization-block {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.utilization-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.utilization-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text-primary);
}

.fit-summary {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.8125rem;
  font-weight: 600;
}

.fit-summary.is-ok {
  color: #15803d;
}

.fit-summary.is-error {
  color: var(--color-error-text);
}

.axis-bars {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.axis-bar-row {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.axis-bar-meta {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2);
  font-size: 0.8rem;
  color: var(--color-text-secondary);
}

.axis-bar-values {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  color: var(--color-text-primary);
}

.axis-track {
  height: 7px;
  border-radius: var(--radius-full);
  background-color: var(--color-border);
  overflow: hidden;
}

.axis-fill {
  height: 100%;
  border-radius: var(--radius-full);
  transition: width var(--transition-base);
}

.fill-ok {
  background-color: #16a34a;
}

.fill-warning {
  background-color: #d97706;
}

.fill-error {
  background-color: #dc2626;
}

.warnings-list {
  list-style: none;
  margin: var(--space-4) 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.warning-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  font-size: 0.85rem;
  line-height: 1.45;
}

.warning-warning {
  background-color: var(--color-warning-bg);
  border: 1px solid rgb(180 83 9 / 0.24);
  color: var(--color-warning-text);
}

.warning-error {
  background-color: var(--color-error-bg);
  border: 1px solid rgb(185 28 28 / 0.24);
  color: var(--color-error-text);
}

.warning-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.analytics-empty {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  color: var(--color-text-muted);
}

@media (max-width: 960px) {
  .quote-workspace {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 540px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }
}
</style>
