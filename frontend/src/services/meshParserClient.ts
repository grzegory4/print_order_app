import { BufferAttribute, BufferGeometry } from 'three'
import { StlPricingError, stlPricingService } from '@/services/stlPricingService'
import type { StlAnalysisResult } from '@/types/pricing'
import MeshParserWorker from '@/workers/meshParser.worker?worker'
import type {
  MeshParserRequest,
  MeshParserResponse,
  SupportedModelFormat,
} from '@/workers/meshParser.worker'

export interface ParsedModelResult {
  file: File
  geometry: BufferGeometry
  analysis: StlAnalysisResult
  sourceFormat: SupportedModelFormat
  parseDurationMs: number
}

interface PendingJob {
  resolve: (response: Extract<MeshParserResponse, { ok: true }>) => void
  reject: (error: Error) => void
}

class MeshParserClient {
  private worker: Worker | null = null
  private nextRequestId = 1
  private pendingJobs = new Map<number, PendingJob>()

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') {
      return null
    }

    if (!this.worker) {
      const worker = new MeshParserWorker()
      worker.addEventListener('message', this.handleWorkerMessage)
      worker.addEventListener('error', this.handleWorkerError)
      this.worker = worker
    }

    return this.worker
  }

  private handleWorkerMessage = (event: MessageEvent<MeshParserResponse>): void => {
    const message = event.data
    const job = this.pendingJobs.get(message.id)
    if (!job) return

    this.pendingJobs.delete(message.id)

    if (message.ok) {
      job.resolve(message)
      return
    }

    if (message.errorCode === 'WORKER_ERROR') {
      job.reject(new Error(message.errorMessage))
      return
    }

    job.reject(new StlPricingError(message.errorCode, message.errorMessage))
  }

  private handleWorkerError = (event: ErrorEvent): void => {
    const error = new Error(event.message || 'Błąd wątku roboczego (Web Worker) parsera 3D.')
    for (const job of this.pendingJobs.values()) {
      job.reject(error)
    }
    this.pendingJobs.clear()
    this.dispose()
  }

  async parseFile(file: File): Promise<ParsedModelResult> {
    stlPricingService.validateModelFile(file)

    const startTime = performance.now()
    const buffer = await file.arrayBuffer()
    const worker = this.ensureWorker()

    if (!worker) {
      const geometry = stlPricingService.parseModelBuffer(buffer, file.name)
      const analysis = stlPricingService.analyzeBufferGeometry(geometry, {
        fileName: file.name,
        fileSizeBytes: file.size,
      })
      if (!geometry.getAttribute('normal')) {
        geometry.computeVertexNormals()
      }
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()

      return {
        file,
        geometry,
        analysis,
        sourceFormat: file.name.toLowerCase().endsWith('.obj') ? 'obj' : 'stl',
        parseDurationMs: Math.round(performance.now() - startTime),
      }
    }

    const requestId = this.nextRequestId++
    const response = await new Promise<Extract<MeshParserResponse, { ok: true }>>(
      (resolve, reject) => {
        this.pendingJobs.set(requestId, { resolve, reject })
        const request: MeshParserRequest = {
          id: requestId,
          fileName: file.name,
          fileSizeBytes: file.size,
          buffer,
        }
        worker.postMessage(request, [buffer])
      },
    )

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(response.positions, 3))
    geometry.setAttribute('normal', new BufferAttribute(response.normals, 3))
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()

    return {
      file,
      geometry,
      analysis: response.analysis,
      sourceFormat: response.sourceFormat,
      parseDurationMs: Math.round(performance.now() - startTime),
    }
  }

  dispose(): void {
    if (this.worker) {
      this.worker.removeEventListener('message', this.handleWorkerMessage)
      this.worker.removeEventListener('error', this.handleWorkerError)
      this.worker.terminate()
      this.worker = null
    }
    this.pendingJobs.clear()
  }
}

export const meshParserClient = new MeshParserClient()
