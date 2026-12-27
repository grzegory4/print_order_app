<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { PhShieldCheck, PhWarning } from '@phosphor-icons/vue'

interface TurnstileRenderOptions {
  sitekey: string
  theme?: 'light' | 'dark' | 'auto'
  language?: string
  callback?: (token: string) => void
  'expired-callback'?: () => void
  'error-callback'?: () => void
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string
  reset: (widgetId?: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const TURNSTILE_SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let turnstileScriptPromise: Promise<TurnstileApi> | null = null

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile)
  }

  if (turnstileScriptPromise) {
    return turnstileScriptPromise
  }

  turnstileScriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_URL}"]`,
    )
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.turnstile) resolve(window.turnstile)
        else reject(new Error('Nie udało się zainicjalizować Cloudflare Turnstile.'))
      })
      existing.addEventListener('error', () => {
        reject(new Error('Nie udało się pobrać skryptu Cloudflare Turnstile.'))
      })
      return
    }

    const script = document.createElement('script')
    script.src = TURNSTILE_SCRIPT_URL
    script.async = true
    script.defer = true
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile)
      else reject(new Error('Nie udało się zainicjalizować Cloudflare Turnstile.'))
    }
    script.onerror = () => {
      turnstileScriptPromise = null
      reject(new Error('Nie udało się załadować weryfikacji antyspamowej Cloudflare Turnstile.'))
    }
    document.head.appendChild(script)
  })

  return turnstileScriptPromise
}

const props = withDefaults(
  defineProps<{
    siteKey?: string
  }>(),
  {
    siteKey: '',
  },
)

const emit = defineEmits<{
  verify: [token: string]
  expire: []
  error: [message: string]
}>()

const containerRef = ref<HTMLDivElement | null>(null)
const loadError = ref<string | null>(null)
const widgetId = ref<string | null>(null)

const effectiveSiteKey = computed(
  () => props.siteKey.trim() || import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || '',
)
const isConfigured = computed(() => effectiveSiteKey.value.length > 0)

async function mountWidget(): Promise<void> {
  if (!isConfigured.value || !containerRef.value) return

  loadError.value = null
  try {
    const api = await loadTurnstileScript()
    if (!containerRef.value) return

    widgetId.value = api.render(containerRef.value, {
      sitekey: effectiveSiteKey.value,
      theme: 'light',
      language: 'pl',
      callback: (token: string) => {
        emit('verify', token)
      },
      'expired-callback': () => {
        emit('expire')
      },
      'error-callback': () => {
        const message = 'Weryfikacja antyspamowa nie powiodła się. Odśwież widget i spróbuj ponownie.'
        loadError.value = message
        emit('error', message)
      },
    })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Nie udało się uruchomić weryfikacji Cloudflare Turnstile.'
    loadError.value = message
    emit('error', message)
  }
}

function reset(): void {
  if (widgetId.value && window.turnstile) {
    window.turnstile.reset(widgetId.value)
  }
}

defineExpose({
  reset,
  isConfigured,
})

onMounted(() => {
  void mountWidget()
})

onBeforeUnmount(() => {
  if (widgetId.value && window.turnstile) {
    window.turnstile.remove(widgetId.value)
    widgetId.value = null
  }
})
</script>

<template>
  <div class="turnstile-wrapper">
    <template v-if="isConfigured">
      <div ref="containerRef" class="turnstile-container" />
      <p v-if="loadError" class="turnstile-error" role="alert">
        <PhWarning :size="15" weight="fill" aria-hidden="true" />
        <span>{{ loadError }}</span>
      </p>
    </template>

    <div v-else class="turnstile-dev-notice">
      <PhShieldCheck :size="17" weight="duotone" class="dev-notice-icon" aria-hidden="true" />
      <span>
        Ochrona antyspamowa <strong>Cloudflare Turnstile</strong> aktywuje się automatycznie po
        ustawieniu zmiennej <code>VITE_TURNSTILE_SITE_KEY</code>.
      </span>
    </div>
  </div>
</template>

<style scoped>
.turnstile-wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.turnstile-container {
  min-height: 65px;
}

.turnstile-error {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  color: var(--color-error-text);
}

.turnstile-dev-notice {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  background-color: var(--color-surface-subtle);
  border: 1px dashed var(--color-border-strong);
  font-size: 0.78rem;
  line-height: 1.45;
  color: var(--color-text-muted);
}

.dev-notice-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--color-text-secondary);
}
</style>
