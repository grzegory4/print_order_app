import type { PrintQuoteOptions, PrintQuoteResult } from '@/types/pricing'

export interface StlOrderFormData {
  customerEmail: string
  customerName: string
  customerPhone: string
  notes: string
  rodoConsent: boolean
  turnstileToken: string | null
}

export interface StlOrderSubmissionPayload {
  file: File
  form: StlOrderFormData
  options: PrintQuoteOptions
  quote: PrintQuoteResult
  isModelRotated: boolean
}

export interface StlOrderResponse {
  orderId: string
  status: string
  message: string
  submittedAt: string
}
