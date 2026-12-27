import type { StlOrderResponse, StlOrderSubmissionPayload } from '@/types/order'

const DEFAULT_API_BASE_URL = 'http://localhost:8000'
const REQUEST_TIMEOUT_MS = 30_000

export class OrderApiError extends Error {
  readonly statusCode: number | null

  constructor(message: string, statusCode: number | null = null) {
    super(message)
    this.name = 'OrderApiError'
    this.statusCode = statusCode
  }
}

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim()
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL
  return base.replace(/\/+$/, '')
}

function extractFastApiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback

  const record = payload as Record<string, unknown>
  if (typeof record.detail === 'string' && record.detail.trim().length > 0) {
    return record.detail
  }

  if (Array.isArray(record.detail) && record.detail.length > 0) {
    const first = record.detail[0]
    if (first && typeof first === 'object' && 'msg' in first && typeof first.msg === 'string') {
      return `Błąd walidacji danych: ${first.msg}`
    }
  }

  if (typeof record.message === 'string' && record.message.trim().length > 0) {
    return record.message
  }

  return fallback
}

export function buildStlOrderFormData(payload: StlOrderSubmissionPayload): FormData {
  const formData = new FormData()
  formData.append('file', payload.file, payload.file.name)
  formData.append('customer_email', payload.form.customerEmail.trim())

  if (payload.form.customerName.trim().length > 0) {
    formData.append('customer_name', payload.form.customerName.trim())
  }

  if (payload.form.customerPhone.trim().length > 0) {
    formData.append('customer_phone', payload.form.customerPhone.trim())
  }

  if (payload.form.notes.trim().length > 0) {
    formData.append('notes', payload.form.notes.trim())
  }

  formData.append('rodo_consent', String(payload.form.rodoConsent))

  if (payload.form.turnstileToken) {
    formData.append('turnstile_token', payload.form.turnstileToken)
  }

  formData.append('quote_options', JSON.stringify(payload.options))
  formData.append(
    'quote_snapshot',
    JSON.stringify({
      fileName: payload.quote.analysis.fileName,
      fileSizeBytes: payload.quote.analysis.fileSizeBytes,
      dimensionsMm: payload.quote.analysis.dimensionsMm,
      volumeCm3: payload.quote.analysis.volumeCm3,
      surfaceAreaCm2: payload.quote.analysis.surfaceAreaCm2,
      triangleCount: payload.quote.analysis.triangleCount,
      materialName: payload.quote.material.name,
      colorName: payload.quote.color?.name ?? null,
      layerHeightMm: payload.quote.layerHeight.valueMm,
      infillPercent: payload.quote.infill.percent,
      quantity: payload.quote.quantity,
      needsSupports: payload.quote.needsSupports,
      isModelRotated: payload.isModelRotated,
      canBePrintedDirectly: payload.quote.canBePrintedDirectly,
      totalFilamentWeightGrams: payload.quote.totalFilamentWeightGrams,
      totalEstimatedPrintTimeHours: payload.quote.totalEstimatedPrintTimeHours,
      breakdown: payload.quote.breakdown,
      currency: payload.quote.currency,
      warnings: payload.quote.warnings.map((warning) => warning.code),
    }),
  )

  return formData
}

export async function submitStlOrder(
  payload: StlOrderSubmissionPayload,
): Promise<StlOrderResponse> {
  const endpoint = `${getApiBaseUrl()}/api/orders/stl`
  const formData = buildStlOrderFormData(payload)

  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    })

    const contentType = response.headers.get('content-type') ?? ''
    const isJson = contentType.includes('application/json')
    const data: unknown = isJson ? await response.json().catch(() => null) : null

    if (!response.ok) {
      if (response.status === 429) {
        throw new OrderApiError(
          'Zbyt wiele prób wysłania zamówienia. Odczekaj chwilę i spróbuj ponownie.',
          429,
        )
      }

      if (response.status === 413) {
        throw new OrderApiError(
          'Przesyłany plik przekracza maksymalny rozmiar akceptowany przez serwer.',
          413,
        )
      }

      const fallbackMessage =
        response.status === 404
          ? 'Endpoint przyjmowania zamówień (/api/orders/stl) nie jest jeszcze aktywny na serwerze.'
          : `Serwer zwrócił błąd (HTTP ${response.status}). Spróbuj ponownie za chwilę.`

      throw new OrderApiError(
        extractFastApiErrorMessage(data, fallbackMessage),
        response.status,
      )
    }

    const record = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>

    return {
      orderId:
        typeof record.order_id === 'string'
          ? record.order_id
          : typeof record.orderId === 'string'
            ? record.orderId
            : `ZAM-${Date.now().toString(36).toUpperCase()}`,
      status: typeof record.status === 'string' ? record.status : 'received',
      message:
        typeof record.message === 'string'
          ? record.message
          : 'Zamówienie zostało przyjęte. Potwierdzenie wysłano na podany adres e-mail.',
      submittedAt:
        typeof record.submitted_at === 'string'
          ? record.submitted_at
          : typeof record.submittedAt === 'string'
            ? record.submittedAt
            : new Date().toISOString(),
    }
  } catch (error) {
    if (error instanceof OrderApiError) {
      throw error
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new OrderApiError(
        'Przekroczono czas oczekiwania na odpowiedź serwera. Sprawdź połączenie i spróbuj ponownie.',
      )
    }

    throw new OrderApiError(
      'Nie udało się połączyć z serwerem zamówień. Upewnij się, że backend FastAPI jest uruchomiony.',
    )
  } finally {
    window.clearTimeout(timeoutId)
  }
}
