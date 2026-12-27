<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  PhArrowsClockwise,
  PhCheckCircle,
  PhCircleNotch,
  PhCloudArrowUp,
  PhCube,
  PhFileCode,
  PhTrash,
  PhWarningCircle,
} from '@phosphor-icons/vue'

export interface LoadedModelFileSummary {
  name: string
  sizeBytes: number
  triangleCount: number
  parseDurationMs: number
  format: 'stl' | 'obj'
}

const props = withDefaults(
  defineProps<{
    maxFileSizeMb: number
    supportedExtensions: string[]
    isParsing?: boolean
    errorMessage?: string | null
    loadedFile?: LoadedModelFileSummary | null
  }>(),
  {
    isParsing: false,
    errorMessage: null,
    loadedFile: null,
  },
)

const emit = defineEmits<{
  'file-selected': [file: File]
  clear: []
  'load-sample': []
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const dragDepth = ref(0)
const isDragActive = computed(() => dragDepth.value > 0)

const acceptAttribute = computed(() => props.supportedExtensions.join(','))
const formattedExtensions = computed(() =>
  props.supportedExtensions.map((ext) => ext.replace('.', '').toUpperCase()),
)

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('pl-PL').format(value)
}

function openFileDialog(): void {
  if (props.isParsing) return
  fileInputRef.value?.click()
}

function handleInputChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) {
    emit('file-selected', file)
  }
  // Reset input value so selecting the same file again still fires change.
  input.value = ''
}

function hasFilesPayload(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

function handleDragEnter(event: DragEvent): void {
  if (!hasFilesPayload(event)) return
  event.preventDefault()
  event.stopPropagation()
  dragDepth.value += 1
}

function handleDragOver(event: DragEvent): void {
  if (!hasFilesPayload(event)) return
  event.preventDefault()
  event.stopPropagation()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy'
  }
}

function handleDragLeave(event: DragEvent): void {
  if (!hasFilesPayload(event)) return
  event.preventDefault()
  event.stopPropagation()
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

function handleDrop(event: DragEvent): void {
  if (!hasFilesPayload(event)) return
  event.preventDefault()
  event.stopPropagation()
  dragDepth.value = 0

  if (props.isParsing) return

  const files = event.dataTransfer?.files
  if (!files || files.length === 0) return

  // Prefer first file matching supported extensions if multiple files were dropped.
  const lowerExts = props.supportedExtensions.map((ext) => ext.toLowerCase())
  const preferredFile =
    Array.from(files).find((candidate) =>
      lowerExts.some((ext) => candidate.name.toLowerCase().endsWith(ext)),
    ) ?? files[0]

  if (preferredFile) {
    emit('file-selected', preferredFile)
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    openFileDialog()
  }
}
</script>

<template>
  <div class="dropzone-wrapper">
    <input
      ref="fileInputRef"
      type="file"
      class="sr-only"
      :accept="acceptAttribute"
      :disabled="isParsing"
      @change="handleInputChange"
    />

    <!-- Compact loaded state (still accepts drag & drop to replace model) -->
    <div
      v-if="loadedFile && !isParsing"
      class="loaded-dropzone"
      :class="{ 'is-drag-active': isDragActive }"
      @dragenter="handleDragEnter"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
    >
      <div class="loaded-main">
        <div class="loaded-icon" aria-hidden="true">
          <PhFileCode :size="24" weight="duotone" />
        </div>

        <div class="loaded-details">
          <div class="loaded-title-row">
            <span class="format-badge">{{ loadedFile.format.toUpperCase() }}</span>
            <strong class="loaded-name" :title="loadedFile.name">{{ loadedFile.name }}</strong>
            <PhCheckCircle
              :size="17"
              weight="fill"
              class="loaded-check"
              aria-label="Plik wczytany poprawnie"
            />
          </div>
          <p class="loaded-meta">
            <span>{{ formatFileSize(loadedFile.sizeBytes) }}</span>
            <span aria-hidden="true">·</span>
            <span>{{ formatNumber(loadedFile.triangleCount) }} trójkątów</span>
            <span aria-hidden="true">·</span>
            <span>analiza {{ loadedFile.parseDurationMs }} ms</span>
            <span class="replace-hint">· przeciągnij nowy plik, aby podmienić</span>
          </p>
        </div>
      </div>

      <div class="loaded-actions">
        <button type="button" class="btn btn-secondary btn-sm" @click="openFileDialog">
          <PhArrowsClockwise :size="15" weight="bold" aria-hidden="true" />
          <span>Zmień plik</span>
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm btn-danger-ghost"
          aria-label="Usuń załadowany model"
          @click="emit('clear')"
        >
          <PhTrash :size="15" weight="bold" aria-hidden="true" />
          <span>Usuń</span>
        </button>
      </div>

      <div v-if="isDragActive" class="replace-overlay" aria-hidden="true">
        <PhCloudArrowUp :size="24" weight="duotone" />
        <span>Upuść nowy plik, aby podmienić model</span>
      </div>
    </div>

    <!-- Empty / Parsing dropzone -->
    <div
      v-else
      role="button"
      :tabindex="isParsing ? -1 : 0"
      class="dropzone-area"
      :class="{
        'is-drag-active': isDragActive,
        'is-parsing': isParsing,
        'has-error': Boolean(errorMessage),
      }"
      :aria-busy="isParsing"
      aria-label="Strefa wgrywania pliku 3D. Kliknij lub przeciągnij plik STL albo OBJ."
      @click="openFileDialog"
      @keydown="handleKeydown"
      @dragenter="handleDragEnter"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
    >
      <template v-if="isParsing">
        <div class="dropzone-icon is-spinning" aria-hidden="true">
          <PhCircleNotch :size="30" weight="bold" />
        </div>
        <div class="dropzone-copy">
          <h2 class="dropzone-title">Analizowanie geometrii modelu 3D…</h2>
          <p class="dropzone-subtitle">
            Odczytywanie siatki trójkątów i obliczanie objętości w tle (Web Worker).
          </p>
        </div>
      </template>

      <template v-else>
        <div class="dropzone-icon" aria-hidden="true">
          <PhCloudArrowUp :size="32" weight="duotone" />
        </div>

        <div class="dropzone-copy">
          <h2 class="dropzone-title">
            {{
              isDragActive
                ? 'Upuść plik, aby wyświetlić podgląd 3D'
                : 'Przeciągnij i upuść model 3D tutaj'
            }}
          </h2>
          <p class="dropzone-subtitle">
            lub <span class="dropzone-link">wybierz plik z dysku</span> — analiza odbywa się
            lokalnie w Twojej przeglądarce.
          </p>
        </div>

        <div class="dropzone-specs" aria-label="Wymagania dotyczące pliku">
          <span v-for="ext in formattedExtensions" :key="ext" class="spec-pill">
            .{{ ext }}
          </span>
          <span class="spec-divider" aria-hidden="true">·</span>
          <span class="spec-text">Maks. {{ maxFileSizeMb }} MB</span>
        </div>

        <div class="dropzone-footer" @click.stop>
          <button
            type="button"
            class="btn btn-secondary btn-sm sample-btn"
            @click="emit('load-sample')"
          >
            <PhCube :size="16" weight="duotone" aria-hidden="true" />
            <span>Załaduj przykładowy model (uchwyt kątowy)</span>
          </button>
        </div>
      </template>
    </div>

    <!-- Validation / parse error banner -->
    <div v-if="errorMessage" class="dropzone-error" role="alert">
      <PhWarningCircle :size="18" weight="fill" class="error-icon" aria-hidden="true" />
      <span>{{ errorMessage }}</span>
    </div>
  </div>
</template>

<style scoped>
.dropzone-wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.dropzone-area {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-8) var(--space-6);
  text-align: center;
  border: 2px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
  background:
    radial-gradient(circle at top center, rgb(234 88 12 / 0.05), transparent 65%),
    var(--color-surface);
  cursor: pointer;
  transition:
    border-color var(--transition-fast),
    background-color var(--transition-fast),
    box-shadow var(--transition-fast),
    transform var(--transition-fast);
}

.dropzone-area:hover:not(.is-parsing) {
  border-color: var(--color-primary);
  background:
    radial-gradient(circle at top center, rgb(234 88 12 / 0.08), transparent 65%),
    var(--color-surface);
  box-shadow: var(--shadow-md);
}

.dropzone-area.is-drag-active {
  border-color: var(--color-primary);
  border-style: solid;
  background-color: var(--color-primary-soft);
  box-shadow: 0 0 0 4px rgb(234 88 12 / 0.14);
  transform: scale(1.005);
}

.dropzone-area.has-error {
  border-color: rgb(185 28 28 / 0.45);
}

.dropzone-area.is-parsing {
  cursor: progress;
  border-style: solid;
  border-color: var(--color-primary-border);
  background-color: var(--color-surface);
}

.dropzone-icon {
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  border-radius: var(--radius-lg);
  background-color: var(--color-primary-soft);
  border: 1px solid var(--color-primary-border);
  color: var(--color-primary);
  transition: transform var(--transition-fast);
}

.dropzone-area.is-drag-active .dropzone-icon {
  transform: translateY(-2px) scale(1.06);
}

.dropzone-icon.is-spinning :deep(svg) {
  animation: spin 0.9s linear infinite;
}

.dropzone-copy {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.dropzone-title {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.dropzone-subtitle {
  margin: 0;
  font-size: 0.9rem;
  color: var(--color-text-secondary);
}

.dropzone-link {
  color: var(--color-primary-hover);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.dropzone-specs {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-2);
  margin-top: var(--space-1);
}

.spec-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: var(--radius-sm);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-primary);
}

.spec-divider,
.spec-text {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.dropzone-footer {
  margin-top: var(--space-2);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
  width: 100%;
  max-width: 420px;
  display: flex;
  justify-content: center;
}

.sample-btn {
  font-size: 0.8125rem;
}

/* Compact loaded state */
.loaded-dropzone {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-4);
  padding: var(--space-4) var(--space-5);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  transition:
    border-color var(--transition-fast),
    box-shadow var(--transition-fast);
  overflow: hidden;
}

.loaded-dropzone.is-drag-active {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 4px rgb(234 88 12 / 0.14);
}

.loaded-main {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  flex: 1 1 280px;
}

.loaded-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: var(--radius-md);
  background-color: var(--color-primary-soft);
  border: 1px solid var(--color-primary-border);
  color: var(--color-primary);
}

.loaded-details {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.loaded-title-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.format-badge {
  flex-shrink: 0;
  padding: 0.1rem 0.4rem;
  border-radius: var(--radius-sm);
  background-color: var(--color-accent);
  color: var(--color-text-inverse);
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.loaded-name {
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.loaded-check {
  flex-shrink: 0;
  color: #16a34a;
}

.loaded-meta {
  margin: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.35rem;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.replace-hint {
  color: var(--color-text-muted);
}

.loaded-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex-shrink: 0;
}

.btn-sm {
  padding: 0.45rem 0.8rem;
  font-size: 0.8125rem;
}

.btn-danger-ghost:hover {
  background-color: var(--color-error-bg);
  color: var(--color-error-text);
}

.replace-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  background-color: rgb(255 247 237 / 0.94);
  color: var(--color-primary-hover);
  font-weight: 700;
  font-size: 0.9375rem;
  pointer-events: none;
}

/* Error alert */
.dropzone-error {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-error-bg);
  border: 1px solid rgb(185 28 28 / 0.22);
  color: var(--color-error-text);
  font-size: 0.875rem;
  line-height: 1.45;
}

.error-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 640px) {
  .dropzone-area {
    padding: var(--space-6) var(--space-4);
  }

  .replace-hint {
    display: none;
  }

  .loaded-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
