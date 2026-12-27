import type { BufferAttribute, BufferGeometry, InterleavedBufferAttribute } from 'three'
import { StlPricingError, stlPricingService, type StlPricingErrorCode } from '@/services/stlPricingService'
import type { StlAnalysisResult } from '@/types/pricing'

export type SupportedModelFormat = 'stl' | 'obj'

export interface MeshParserRequest {
  id: number
  fileName: string
  fileSizeBytes: number
  buffer: ArrayBuffer
}

export type MeshParserResponse =
  | {
      id: number
      ok: true
      positions: Float32Array
      normals: Float32Array
      analysis: StlAnalysisResult
      sourceFormat: SupportedModelFormat
    }
  | {
      id: number
      ok: false
      errorCode: StlPricingErrorCode | 'WORKER_ERROR'
      errorMessage: string
    }

function extractFloat32Attribute(attr: BufferAttribute | InterleavedBufferAttribute): Float32Array {
  const result = new Float32Array(attr.count * 3)
  for (let i = 0; i < attr.count; i++) {
    result[i * 3] = attr.getX(i)
    result[i * 3 + 1] = attr.getY(i)
    result[i * 3 + 2] = attr.getZ(i)
  }
  return result
}

function getSourceFormat(fileName: string): SupportedModelFormat {
  return fileName.toLowerCase().endsWith('.obj') ? 'obj' : 'stl'
}

self.addEventListener('message', (event: MessageEvent<MeshParserRequest>) => {
  const { id, fileName, fileSizeBytes, buffer } = event.data

  let parsedGeometry: BufferGeometry | null = null
  let flatGeometry: BufferGeometry | null = null

  try {
    parsedGeometry = stlPricingService.parseModelBuffer(buffer, fileName)
    const analysis = stlPricingService.analyzeBufferGeometry(parsedGeometry, {
      fileName,
      fileSizeBytes,
    })

    flatGeometry = parsedGeometry.index ? parsedGeometry.toNonIndexed() : parsedGeometry

    if (!flatGeometry.getAttribute('normal')) {
      flatGeometry.computeVertexNormals()
    }

    const positionAttr = flatGeometry.getAttribute('position')
    const normalAttr = flatGeometry.getAttribute('normal')

    if (!positionAttr || !normalAttr) {
      throw new StlPricingError(
        'INVALID_GEOMETRY',
        'Nie udało się wyodrębnić wierzchołków i wektorów normalnych modelu.',
      )
    }

    const positions = extractFloat32Attribute(positionAttr)
    const normals = extractFloat32Attribute(normalAttr)

    const response: MeshParserResponse = {
      id,
      ok: true,
      positions,
      normals,
      analysis,
      sourceFormat: getSourceFormat(fileName),
    }

    self.postMessage(response, { transfer: [positions.buffer, normals.buffer] })
  } catch (error) {
    const response: MeshParserResponse =
      error instanceof StlPricingError
        ? {
            id,
            ok: false,
            errorCode: error.code,
            errorMessage: error.message,
          }
        : {
            id,
            ok: false,
            errorCode: 'WORKER_ERROR',
            errorMessage:
              error instanceof Error
                ? error.message
                : 'Wystąpił nieoczekiwany błąd podczas analizy pliku 3D.',
          }

    self.postMessage(response)
  } finally {
    if (flatGeometry && flatGeometry !== parsedGeometry) {
      flatGeometry.dispose()
    }
    parsedGeometry?.dispose()
  }
})
