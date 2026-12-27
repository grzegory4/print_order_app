<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui'
import {
  PhCheck,
  PhCheckCircle,
  PhCircleNotch,
  PhEnvelopeSimple,
  PhInfo,
  PhPaperPlaneTilt,
  PhPhone,
  PhUser,
  PhWarning,
  PhWarningCircle,
} from '@phosphor-icons/vue'
import TurnstileWidget from '@/components/common/TurnstileWidget.vue'
import { submitStlOrder } from '@/services/orderApiService'
import type { StlOrderFormData, StlOrderResponse } from '@/types/order'
import type { PrintQuoteOptions, PrintQuoteResult } from '@/types/pricing'

const MAX_NOTES_LENGTH = 1000
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const props = defineProps<{
  modelFile: File | null
  quote: PrintQuoteResult | null
  quoteOptions: PrintQuoteOptions
  isModelRotated: boolean
}>()

const emit = defineEmits<{
  'order-submitted': [response: StlOrderResponse]
  'reset-flow': []
}>()

const turnstileRef = ref<InstanceType<typeof TurnstileWidget> | null>(null)
const isTurnstileConfigured = computed(
  () => (import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? '').length > 0,
)

const form = reactive<StlOrderFormData>({
  customerEmail: '',
  customerName: '',
  customerPhone: '',
  notes: '',
  rodoConsent: false,
  turnstileToken: null,
})

const touched = reactive({
  customerEmail: false,
  customerPhone: false,
  notes: false,
  rodoConsent: false,
  turnstile: false,
})

const isSubmitting = ref(false)
const submitError = ref<string | null>(null)
const submittedResult = ref<{
  response: StlOrderResponse
  email: string
  fileName: string
  materialSummary: string
  totalGrossFormatted: string
} | null>(null)

const hasModelAndQuote = computed(() => props.modelFile !== null && props.quote !== null)
const isDfmInquiry = computed(() => Boolean(props.quote && !props.quote.canBePrintedDirectly))

const emailError = computed<string | null>(() => {
  if (!touched.customerEmail) return null
  const value = form.customerEmail.trim()
  if (!value) return 'Podaj adres e-mail do potwierdzenia zamówienia.'
  if (!EMAIL_REGEX.test(value)) return 'Podaj poprawny adres e-mail (np. jan@firma.pl).'
  return null
})

const phoneError = computed<string | null>(() => {
  if (!touched.customerPhone) return null
  const value = form.customerPhone.trim()
  if (!value) return null
  const digits = value.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) {
    return 'Podaj poprawny numer telefonu (od 7 do 15 cyfr) lub pozostaw pole puste.'
  }
  return null
})

const notesError = computed<string | null>(() => {
  if (!touched.notes) return null
  if (form.notes.length > MAX_NOTES_LENGTH) {
    return `Uwagi mogą mieć maksymalnie ${MAX_NOTES_LENGTH} znaków.`
  }
  return null
})

const consentError = computed<string | null>(() => {
  if (!touched.rodoConsent) return null
  if (!form.rodoConsent) {
    return 'Zaakceptuj regulamin i klauzulę RODO, aby wysłać zamówienie.'
  }
  return null
})

const turnstileError = computed<string | null>(() => {
  if (!isTurnstileConfigured.value || !touched.turnstile) return null
  if (!form.turnstileToken) {
    return 'Potwierdź weryfikację antyspamową Cloudflare Turnstile.'
  }
  return null
})

const isFormValid = computed(() => {
  const emailOk = EMAIL_REGEX.test(form.customerEmail.trim())
  const phoneDigits = form.customerPhone.trim().replace(/\D/g, '')
  const phoneOk =
    form.customerPhone.trim().length === 0 || (phoneDigits.length >= 7 && phoneDigits.length <= 15)
  const notesOk = form.notes.length <= MAX_NOTES_LENGTH
  const consentOk = form.rodoConsent
  const turnstileOk = !isTurnstileConfigured.value || Boolean(form.turnstileToken)

  return emailOk && phoneOk && notesOk && consentOk && turnstileOk
})

const canSubmit = computed(() => hasModelAndQuote.value && !isSubmitting.value)

function formatCurrency(value: number, currency: string): string {
  return `${new Intl.NumberFormat('pl-PL', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} ${currency}`
}

function markAllTouched(): void {
  touched.customerEmail = true
  touched.customerPhone = true
  touched.notes = true
  touched.rodoConsent = true
  touched.turnstile = true
}

function handleTurnstileVerify(token: string): void {
  form.turnstileToken = token
  submitError.value = null
}

function handleTurnstileExpire(): void {
  form.turnstileToken = null
}

function handleTurnstileError(message: string): void {
  form.turnstileToken = null
  submitError.value = message
}

async function handleSubmit(): Promise<void> {
  markAllTouched()
  submitError.value = null

  if (!props.modelFile || !props.quote) {
    submitError.value = 'Najpierw wgraj plik 3D (.stl lub .obj), aby wysłać zamówienie.'
    return
  }

  if (!isFormValid.value) {
    return
  }

  isSubmitting.value = true

  try {
    const response = await submitStlOrder({
      file: props.modelFile,
      form: { ...form },
      options: { ...props.quoteOptions },
      quote: props.quote,
      isModelRotated: props.isModelRotated,
    })

    const materialSummary = [
      props.quote.material.name,
      props.quote.color?.name,
      `${props.quote.layerHeight.valueMm.toFixed(2)} mm`,
      `${props.quote.infill.percent}%`,
      `${props.quote.quantity} szt.`,
    ]
      .filter(Boolean)
      .join(' · ')

    submittedResult.value = {
      response,
      email: form.customerEmail.trim(),
      fileName: props.modelFile.name,
      materialSummary,
      totalGrossFormatted: formatCurrency(props.quote.breakdown.totalGross, props.quote.currency),
    }

    emit('order-submitted', response)
  } catch (error) {
    submitError.value =
      error instanceof Error
        ? error.message
        : 'Nie udało się wysłać zamówienia. Spróbuj ponownie za chwilę.'

    if (isTurnstileConfigured.value) {
      form.turnstileToken = null
      turnstileRef.value?.reset()
    }
  } finally {
    isSubmitting.value = false
  }
}

function startAnotherOrder(resetModel: boolean): void {
  submittedResult.value = null
  submitError.value = null
  form.notes = ''
  form.rodoConsent = false
  form.turnstileToken = null
  touched.customerEmail = false
  touched.customerPhone = false
  touched.notes = false
  touched.rodoConsent = false
  touched.turnstile = false
  turnstileRef.value?.reset()

  if (resetModel) {
    emit('reset-flow')
  }
}

// Clear previous submission error if the user uploads a different file
watch(
  () => props.modelFile,
  () => {
    submitError.value = null
  },
)
</script>

<template>
  <div class="surface-card order-card">
    <div class="order-header">
      <h2 class="card-heading">
        <PhPaperPlaneTilt :size="20" weight="duotone" aria-hidden="true" />
        <span>Finalizacja zamówienia</span>
      </h2>
      <span class="no-account-badge">Bez rejestracji</span>
    </div>

    <!-- Confirmation state after successful submission -->
    <div v-if="submittedResult" class="success-panel" role="status" aria-live="polite">
      <div class="success-icon" aria-hidden="true">
        <PhCheckCircle :size="34" weight="fill" />
      </div>
      <h3 class="success-title">Zamówienie zostało wysłane!</h3>
      <p class="success-copy">
        {{ submittedResult.response.message }}
      </p>

      <div class="success-summary">
        <div class="summary-line">
          <span>Numer zgłoszenia</span>
          <strong class="mono-value">{{ submittedResult.response.orderId }}</strong>
        </div>
        <div class="summary-line">
          <span>Potwierdzenie e-mail</span>
          <strong>{{ submittedResult.email }}</strong>
        </div>
        <div class="summary-line">
          <span>Plik modelu</span>
          <strong class="truncate-value" :title="submittedResult.fileName">
            {{ submittedResult.fileName }}
          </strong>
        </div>
        <div class="summary-line">
          <span>Konfiguracja</span>
          <strong>{{ submittedResult.materialSummary }}</strong>
        </div>
        <div class="summary-line summary-line-total">
          <span>Szacowana cena brutto</span>
          <strong class="mono-value">{{ submittedResult.totalGrossFormatted }}</strong>
        </div>
      </div>

      <div class="success-actions">
        <button
          type="button"
          class="btn btn-primary btn-full"
          @click="startAnotherOrder(true)"
        >
          Wyceń kolejny model
        </button>
        <button
          type="button"
          class="btn btn-secondary btn-full"
          @click="startAnotherOrder(false)"
        >
          Wyślij ten model z innymi parametrami
        </button>
      </div>
    </div>

    <!-- Order submission form -->
    <form v-else class="order-form" novalidate @submit.prevent="handleSubmit">
      <p class="order-intro">
        Zamówienie i plik 3D trafią bezpośrednio na naszą skrzynkę e-mail — bez zakładania konta i
        bez zapisu danych w bazie.
      </p>

      <!-- E-mail (required) -->
      <div class="field-group">
        <label for="order-email" class="field-label">
          <span>Adres e-mail</span>
          <span class="required-mark" aria-hidden="true">*</span>
        </label>
        <div class="input-with-icon">
          <PhEnvelopeSimple :size="17" weight="duotone" class="input-icon" aria-hidden="true" />
          <input
            id="order-email"
            v-model="form.customerEmail"
            type="email"
            autocomplete="email"
            placeholder="jan.kowalski@firma.pl"
            class="text-input has-leading-icon"
            :class="{ 'is-invalid': Boolean(emailError) }"
            :disabled="isSubmitting"
            :aria-invalid="Boolean(emailError)"
            :aria-describedby="emailError ? 'order-email-error' : 'order-email-hint'"
            required
            @blur="touched.customerEmail = true"
          />
        </div>
        <p v-if="emailError" id="order-email-error" class="field-error" role="alert">
          {{ emailError }}
        </p>
        <p v-else id="order-email-hint" class="field-hint">
          Na ten adres otrzymasz potwierdzenie zamówienia i informacje o realizacji.
        </p>
      </div>

      <!-- Optional Name & Phone row -->
      <div class="field-row-2">
        <div class="field-group">
          <label for="order-name" class="field-label">
            <span>Imię / Firma</span>
            <span class="optional-tag">(opcjonalnie)</span>
          </label>
          <div class="input-with-icon">
            <PhUser :size="16" weight="duotone" class="input-icon" aria-hidden="true" />
            <input
              id="order-name"
              v-model="form.customerName"
              type="text"
              autocomplete="name"
              maxlength="100"
              placeholder="Jan Kowalski"
              class="text-input has-leading-icon"
              :disabled="isSubmitting"
            />
          </div>
        </div>

        <div class="field-group">
          <label for="order-phone" class="field-label">
            <span>Telefon</span>
            <span class="optional-tag">(opcjonalnie)</span>
          </label>
          <div class="input-with-icon">
            <PhPhone :size="16" weight="duotone" class="input-icon" aria-hidden="true" />
            <input
              id="order-phone"
              v-model="form.customerPhone"
              type="tel"
              autocomplete="tel"
              placeholder="+48 600 123 456"
              class="text-input has-leading-icon"
              :class="{ 'is-invalid': Boolean(phoneError) }"
              :disabled="isSubmitting"
              :aria-invalid="Boolean(phoneError)"
              :aria-describedby="phoneError ? 'order-phone-error' : undefined"
              @blur="touched.customerPhone = true"
            />
          </div>
          <p v-if="phoneError" id="order-phone-error" class="field-error" role="alert">
            {{ phoneError }}
          </p>
        </div>
      </div>

      <!-- Optional notes -->
      <div class="field-group">
        <div class="field-label-row">
          <label for="order-notes" class="field-label">
            <span>Uwagi do wydruku</span>
            <span class="optional-tag">(opcjonalnie)</span>
          </label>
          <span class="char-counter" :class="{ 'is-over': form.notes.length > MAX_NOTES_LENGTH }">
            {{ form.notes.length }} / {{ MAX_NOTES_LENGTH }}
          </span>
        </div>
        <textarea
          id="order-notes"
          v-model="form.notes"
          rows="3"
          :maxlength="MAX_NOTES_LENGTH + 50"
          placeholder="Np. preferowana orientacja warstw, kluczowe tolerancje pasowań, preferowany termin odbioru lub wysyłki..."
          class="text-area"
          :class="{ 'is-invalid': Boolean(notesError) }"
          :disabled="isSubmitting"
          :aria-invalid="Boolean(notesError)"
          :aria-describedby="notesError ? 'order-notes-error' : undefined"
          @blur="touched.notes = true"
        />
        <p v-if="notesError" id="order-notes-error" class="field-error" role="alert">
          {{ notesError }}
        </p>
      </div>

      <!-- RODO & Terms Consent -->
      <div class="field-group">
        <div class="consent-row" :class="{ 'is-invalid': Boolean(consentError) }">
          <CheckboxRoot
            id="order-rodo"
            :model-value="form.rodoConsent"
            :disabled="isSubmitting"
            class="checkbox-root"
            :aria-invalid="Boolean(consentError)"
            :aria-describedby="consentError ? 'order-consent-error' : undefined"
            @update:model-value="
              (val) => {
                form.rodoConsent = val === true
                touched.rodoConsent = true
              }
            "
          >
            <CheckboxIndicator class="checkbox-indicator">
              <PhCheck :size="12" weight="bold" aria-hidden="true" />
            </CheckboxIndicator>
          </CheckboxRoot>

          <label for="order-rodo" class="consent-label">
            Akceptuję
            <RouterLink to="/regulamin" class="inline-link">regulamin</RouterLink>
            oraz wyrażam zgodę na przetwarzanie podanych danych wyłącznie w celu realizacji tego
            zamówienia drogą mailową zgodnie z
            <RouterLink to="/polityka-prywatnosci" class="inline-link">
              polityką prywatności (RODO)</RouterLink
            >.<span class="required-mark" aria-hidden="true"> *</span>
          </label>
        </div>
        <p v-if="consentError" id="order-consent-error" class="field-error" role="alert">
          {{ consentError }}
        </p>
      </div>

      <!-- Cloudflare Turnstile -->
      <div class="field-group">
        <TurnstileWidget
          ref="turnstileRef"
          @verify="handleTurnstileVerify"
          @expire="handleTurnstileExpire"
          @error="handleTurnstileError"
        />
        <p v-if="turnstileError" class="field-error" role="alert">
          {{ turnstileError }}
        </p>
      </div>

      <!-- Pre-submit context banners -->
      <div v-if="!hasModelAndQuote" class="precheck-info">
        <PhInfo :size="16" weight="fill" class="banner-icon" aria-hidden="true" />
        <span>Wgraj plik <code>.stl</code> lub <code>.obj</code>, aby odblokować wysyłkę zamówienia.</span>
      </div>

      <div v-else-if="isDfmInquiry" class="precheck-warning">
        <PhWarning :size="16" weight="fill" class="banner-icon" aria-hidden="true" />
        <span>
          Model przekracza pole robocze drukarki — formularz wyśle zgłoszenie do indywidualnej
          weryfikacji DFM (np. podziału na części).
        </span>
      </div>

      <!-- Compact recap right before submit -->
      <div v-if="hasModelAndQuote && modelFile && quote" class="submit-recap">
        <div class="recap-file" :title="modelFile.name">{{ modelFile.name }}</div>
        <div class="recap-meta">
          <span>{{ quote.material.name }} · {{ quote.quantity }} szt.</span>
          <strong class="recap-price">
            {{ formatCurrency(quote.breakdown.totalGross, quote.currency) }}
          </strong>
        </div>
      </div>

      <!-- API / Submission Error -->
      <div v-if="submitError" class="submit-error-banner" role="alert">
        <PhWarningCircle :size="18" weight="fill" class="banner-icon" aria-hidden="true" />
        <span>{{ submitError }}</span>
      </div>

      <button
        type="submit"
        class="btn btn-primary btn-submit"
        :disabled="!canSubmit"
        :aria-busy="isSubmitting"
      >
        <PhCircleNotch
          v-if="isSubmitting"
          :size="18"
          weight="bold"
          class="spinner-icon"
          aria-hidden="true"
        />
        <PhPaperPlaneTilt v-else :size="18" weight="bold" aria-hidden="true" />
        <span>
          {{
            isSubmitting
              ? 'Wysyłanie zamówienia…'
              : isDfmInquiry
                ? 'Wyślij zapytanie do weryfikacji DFM'
                : 'Wyślij zamówienie'
          }}
        </span>
      </button>
    </form>
  </div>
</template>

<style scoped>
.order-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.order-header {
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

.no-account-badge {
  padding: 0.16rem 0.55rem;
  border-radius: var(--radius-full);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.order-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.order-intro {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--color-text-secondary);
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.field-row-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}

.field-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.field-label {
  display: inline-flex;
  align-items: baseline;
  gap: 0.25rem;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--color-text-primary);
}

.required-mark {
  color: var(--color-error-text);
  font-weight: 700;
}

.optional-tag {
  font-weight: 400;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.char-counter {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--color-text-muted);
}

.char-counter.is-over {
  color: var(--color-error-text);
  font-weight: 700;
}

.input-with-icon {
  position: relative;
  display: flex;
  align-items: center;
}

.input-icon {
  position: absolute;
  left: 0.75rem;
  color: var(--color-text-muted);
  pointer-events: none;
}

.text-input,
.text-area {
  width: 100%;
  padding: 0.56rem 0.75rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 0.875rem;
  line-height: 1.4;
  transition:
    border-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.text-input.has-leading-icon {
  padding-left: 2.3rem;
}

.text-area {
  resize: vertical;
  min-height: 82px;
}

.text-input:hover:not(:disabled),
.text-area:hover:not(:disabled) {
  border-color: var(--color-text-muted);
}

.text-input:focus,
.text-area:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgb(234 88 12 / 0.14);
}

.text-input.is-invalid,
.text-area.is-invalid {
  border-color: var(--color-error-text);
}

.text-input:disabled,
.text-area:disabled {
  background-color: var(--color-surface-subtle);
  cursor: not-allowed;
  opacity: 0.7;
}

.field-hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.field-error {
  margin: 0;
  font-size: 0.76rem;
  font-weight: 500;
  color: var(--color-error-text);
}

/* Consent Checkbox */
.consent-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
  transition: border-color var(--transition-fast);
}

.consent-row.is-invalid {
  border-color: rgb(185 28 28 / 0.45);
  background-color: var(--color-error-bg);
}

.checkbox-root {
  flex-shrink: 0;
  margin-top: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 19px;
  height: 19px;
  padding: 0;
  border-radius: 5px;
  border: 1.5px solid var(--color-border-strong);
  background-color: var(--color-surface);
  color: var(--color-text-inverse);
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    border-color var(--transition-fast);
}

.checkbox-root[data-state='checked'] {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

.checkbox-indicator {
  display: flex;
  align-items: center;
  justify-content: center;
}

.consent-label {
  font-size: 0.78rem;
  line-height: 1.45;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.inline-link {
  color: var(--color-primary-hover);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
}

/* Pre-check & recap banners */
.precheck-info,
.precheck-warning,
.submit-error-banner {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  font-size: 0.8rem;
  line-height: 1.45;
}

.precheck-info {
  background-color: var(--color-info-bg);
  border: 1px solid rgb(29 78 216 / 0.2);
  color: var(--color-info-text);
}

.precheck-warning {
  background-color: var(--color-warning-bg);
  border: 1px solid rgb(180 83 9 / 0.25);
  color: var(--color-warning-text);
}

.submit-error-banner {
  background-color: var(--color-error-bg);
  border: 1px solid rgb(185 28 28 / 0.28);
  color: var(--color-error-text);
}

.banner-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.submit-recap {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
}

.recap-file {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.recap-meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  font-size: 0.8rem;
  color: var(--color-text-secondary);
}

.recap-price {
  font-family: var(--font-mono);
  font-size: 0.95rem;
  color: var(--color-text-primary);
}

.btn-submit,
.btn-full {
  width: 100%;
  padding-block: 0.72rem;
}

.btn-submit:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}

.spinner-icon {
  animation: spin 0.9s linear infinite;
}

/* Success confirmation state */
.success-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  text-align: center;
}

.success-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background-color: #f0fdf4;
  color: #16a34a;
}

.success-title {
  margin: 0;
  font-size: 1.125rem;
  color: var(--color-text-primary);
}

.success-copy {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.success-summary {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
  text-align: left;
}

.summary-line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  font-size: 0.8rem;
  color: var(--color-text-secondary);
}

.summary-line strong {
  color: var(--color-text-primary);
  text-align: right;
}

.summary-line-total {
  padding-top: 0.5rem;
  border-top: 1px dashed var(--color-border-strong);
  font-size: 0.86rem;
}

.mono-value {
  font-family: var(--font-mono);
}

.truncate-value {
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.success-actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-1);
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 540px) {
  .field-row-2 {
    grid-template-columns: 1fr;
  }
}
</style>
