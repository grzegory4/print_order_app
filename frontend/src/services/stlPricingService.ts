import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import materialsJson from '@root/materials.json'
import pricingJson from '@/config/pricing.json'
import type {
  CadDesignTier,
  Dimensions3D,
  HardwareLimits,
  InfillOption,
  LayerHeightOption,
  MaterialColor,
  MaterialConfig,
  MaterialsCatalog,
  MaterialWithId,
  PricingConfig,
  PrintQuoteOptions,
  PrintQuoteResult,
  QuoteWarning,
  StlAnalysisResult,
} from '@/types/pricing'

export type StlPricingErrorCode =
  | 'INVALID_EXTENSION'
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'INVALID_GEOMETRY'
  | 'UNKNOWN_MATERIAL'
  | 'UNKNOWN_COLOR'
  | 'UNKNOWN_LAYER_HEIGHT'
  | 'UNKNOWN_INFILL'
  | 'INVALID_QUANTITY'

export class StlPricingError extends Error {
  readonly code: StlPricingErrorCode

  constructor(code: StlPricingErrorCode, message: string) {
    super(message)
    this.name = 'StlPricingError'
    this.code = code
  }
}

const MM3_PER_CM3 = 1000
const MM2_PER_CM2 = 100
const BYTES_PER_MB = 1024 * 1024
const GRAMS_PER_KG = 1000
const ASA_WARPING_THRESHOLD_MM = 100

function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals
  return Math.round((value + Number.EPSILON) * factor) / factor
}

function getLowercaseExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.')
  if (dotIndex === -1) return ''
  return fileName.slice(dotIndex).toLowerCase()
}

export class StlPricingService {
  private readonly pricing: PricingConfig
  private readonly materials: MaterialsCatalog
  private readonly stlLoader: STLLoader
  private readonly objLoader: OBJLoader

  constructor(
    pricing: PricingConfig = pricingJson as PricingConfig,
    materials: MaterialsCatalog = materialsJson as MaterialsCatalog,
  ) {
    this.pricing = pricing
    this.materials = materials
    this.stlLoader = new STLLoader()
    this.objLoader = new OBJLoader()
  }

  getPricingConfig(): PricingConfig {
    return this.pricing
  }

  getHardwareLimits(): HardwareLimits {
    return this.pricing.hardwareLimits
  }

  getLayerHeights(): LayerHeightOption[] {
    return this.pricing.calculationEngine.layerHeights
  }

  getInfillOptions(): InfillOption[] {
    return this.pricing.calculationEngine.infillOptions
  }

  getCadDesignTiers(): CadDesignTier[] {
    return this.pricing.cadDesignTiers
  }

  getMaterials(): MaterialWithId[] {
    return Object.entries(this.materials).map(([id, config]) => ({
      id,
      ...config,
    }))
  }

  getMaterialById(materialId: string): MaterialWithId {
    const material: MaterialConfig | undefined = this.materials[materialId]
    if (!material) {
      throw new StlPricingError(
        'UNKNOWN_MATERIAL',
        `Nieznany materiał: "${materialId}". Sprawdź konfigurację materials.json.`,
      )
    }

    return {
      id: materialId,
      ...material,
    }
  }

  validateModelFile(file: File): void {
    const extension = getLowercaseExtension(file.name)
    const supported = this.pricing.hardwareLimits.supportedFileExtensions.map((ext) =>
      ext.toLowerCase(),
    )

    if (!supported.includes(extension)) {
      throw new StlPricingError(
        'INVALID_EXTENSION',
        `Nieobsługiwany format pliku "${file.name}". Obsługiwane formaty to: ${supported.join(', ')}.`,
      )
    }

    if (file.size <= 0) {
      throw new StlPricingError('EMPTY_FILE', `Plik "${file.name}" jest pusty.`)
    }

    const maxBytes = this.pricing.hardwareLimits.maxFileSizeMb * BYTES_PER_MB
    if (file.size > maxBytes) {
      throw new StlPricingError(
        'FILE_TOO_LARGE',
        `Plik "${file.name}" przekracza maksymalny rozmiar ${this.pricing.hardwareLimits.maxFileSizeMb} MB.`,
      )
    }
  }

  validateStlFile(file: File): void {
    const extension = getLowercaseExtension(file.name)
    if (extension !== '.stl') {
      throw new StlPricingError(
        'INVALID_EXTENSION',
        `Nieobsługiwany format pliku "${file.name}". Serwis wyceny STL wymaga pliku z rozszerzeniem .stl.`,
      )
    }

    if (file.size <= 0) {
      throw new StlPricingError('EMPTY_FILE', `Plik "${file.name}" jest pusty.`)
    }

    const maxBytes = this.pricing.hardwareLimits.maxFileSizeMb * BYTES_PER_MB
    if (file.size > maxBytes) {
      throw new StlPricingError(
        'FILE_TOO_LARGE',
        `Plik "${file.name}" przekracza maksymalny rozmiar ${this.pricing.hardwareLimits.maxFileSizeMb} MB.`,
      )
    }
  }

  parseStlBuffer(buffer: ArrayBuffer): BufferGeometry {
    if (buffer.byteLength <= 0) {
      throw new StlPricingError('EMPTY_FILE', 'Przekazany bufor STL jest pusty.')
    }

    const maxBytes = this.pricing.hardwareLimits.maxFileSizeMb * BYTES_PER_MB
    if (buffer.byteLength > maxBytes) {
      throw new StlPricingError(
        'FILE_TOO_LARGE',
        `Rozmiar pliku przekracza limit ${this.pricing.hardwareLimits.maxFileSizeMb} MB.`,
      )
    }

    try {
      return this.stlLoader.parse(buffer)
    } catch (error) {
      const details = error instanceof Error ? error.message : 'Nieznany błąd parsera'
      throw new StlPricingError(
        'INVALID_GEOMETRY',
        `Nie udało się odczytać geometrii z pliku STL: ${details}`,
      )
    }
  }

  parseObjBuffer(buffer: ArrayBuffer): BufferGeometry {
    if (buffer.byteLength <= 0) {
      throw new StlPricingError('EMPTY_FILE', 'Przekazany bufor OBJ jest pusty.')
    }

    const maxBytes = this.pricing.hardwareLimits.maxFileSizeMb * BYTES_PER_MB
    if (buffer.byteLength > maxBytes) {
      throw new StlPricingError(
        'FILE_TOO_LARGE',
        `Rozmiar pliku przekracza limit ${this.pricing.hardwareLimits.maxFileSizeMb} MB.`,
      )
    }

    try {
      const text = new TextDecoder('utf-8').decode(buffer)
      const group = this.objLoader.parse(text)
      group.updateMatrixWorld(true)

      const parts: BufferGeometry[] = []

      group.traverse((child) => {
        if (!(child instanceof Mesh) || !child.geometry) return

        const rawGeometry = child.geometry as BufferGeometry
        const nonIndexed = rawGeometry.index ? rawGeometry.toNonIndexed() : rawGeometry.clone()
        nonIndexed.applyMatrix4(child.matrixWorld)

        const positionAttr = nonIndexed.getAttribute('position')
        if (!positionAttr || positionAttr.count < 3) {
          nonIndexed.dispose()
          return
        }

        // Keep only position data before merging so meshes with differing UV/normal attributes merge cleanly.
        const cleanPart = new BufferGeometry()
        const posArray = new Float32Array(positionAttr.count * 3)
        for (let i = 0; i < positionAttr.count; i++) {
          posArray[i * 3] = positionAttr.getX(i)
          posArray[i * 3 + 1] = positionAttr.getY(i)
          posArray[i * 3 + 2] = positionAttr.getZ(i)
        }
        cleanPart.setAttribute('position', new BufferAttribute(posArray, 3))
        nonIndexed.dispose()
        parts.push(cleanPart)
      })

      if (parts.length === 0) {
        throw new StlPricingError(
          'INVALID_GEOMETRY',
          'Plik OBJ nie zawiera żadnej poprawnej siatki trójkątów.',
        )
      }

      const merged = parts.length === 1 ? parts[0]! : mergeGeometries(parts, false)

      if (parts.length > 1) {
        for (const part of parts) {
          part.dispose()
        }
      }

      if (!merged) {
        throw new StlPricingError(
          'INVALID_GEOMETRY',
          'Nie udało się scalić geometrii zawartej w pliku OBJ.',
        )
      }

      merged.computeVertexNormals()
      return merged
    } catch (error) {
      if (error instanceof StlPricingError) {
        throw error
      }
      const details = error instanceof Error ? error.message : 'Nieznany błąd parsera'
      throw new StlPricingError(
        'INVALID_GEOMETRY',
        `Nie udało się odczytać geometrii z pliku OBJ: ${details}`,
      )
    }
  }

  parseModelBuffer(buffer: ArrayBuffer, fileName: string): BufferGeometry {
    const extension = getLowercaseExtension(fileName)
    if (extension === '.stl') {
      return this.parseStlBuffer(buffer)
    }
    if (extension === '.obj') {
      return this.parseObjBuffer(buffer)
    }
    throw new StlPricingError(
      'INVALID_EXTENSION',
      `Nieobsługiwany format pliku "${fileName}". Obsługiwane formaty to: ${this.pricing.hardwareLimits.supportedFileExtensions.join(', ')}.`,
    )
  }

  evaluateBuildVolumeFit(dimensionsMm: Dimensions3D): {
    fitsBuildVolume: boolean
    fitsAfterZRotation: boolean
    buildVolumeOverflowMm: Dimensions3D
    warnings: QuoteWarning[]
  } {
    const { buildVolumeMm, safeMarginMm, minWallThicknessMm, printerModel } =
      this.pricing.hardwareLimits

    const fitsDirectly =
      dimensionsMm.x <= buildVolumeMm.x &&
      dimensionsMm.y <= buildVolumeMm.y &&
      dimensionsMm.z <= buildVolumeMm.z

    const fitsAfterZRotation =
      dimensionsMm.y <= buildVolumeMm.x &&
      dimensionsMm.x <= buildVolumeMm.y &&
      dimensionsMm.z <= buildVolumeMm.z

    const fitsBuildVolume = fitsDirectly || fitsAfterZRotation

    const buildVolumeOverflowMm: Dimensions3D = {
      x: roundTo(Math.max(0, dimensionsMm.x - buildVolumeMm.x), 2),
      y: roundTo(Math.max(0, dimensionsMm.y - buildVolumeMm.y), 2),
      z: roundTo(Math.max(0, dimensionsMm.z - buildVolumeMm.z), 2),
    }

    const warnings: QuoteWarning[] = []

    if (!fitsBuildVolume) {
      warnings.push({
        code: 'BUILD_VOLUME_EXCEEDED',
        severity: 'error',
        message: `Model (${dimensionsMm.x} × ${dimensionsMm.y} × ${dimensionsMm.z} mm) przekracza pole robocze drukarki ${printerModel} (${buildVolumeMm.x} × ${buildVolumeMm.y} × ${buildVolumeMm.z} mm).`,
      })
    } else {
      const usableX = buildVolumeMm.x - 2 * safeMarginMm
      const usableY = buildVolumeMm.y - 2 * safeMarginMm
      const fitsSafeDirect = dimensionsMm.x <= usableX && dimensionsMm.y <= usableY
      const fitsSafeRotated = dimensionsMm.y <= usableX && dimensionsMm.x <= usableY

      if (!fitsSafeDirect && !fitsSafeRotated) {
        warnings.push({
          code: 'TIGHT_BED_MARGIN',
          severity: 'warning',
          message: `Model znajduje się blisko krawędzi stołu roboczego (margines bezpieczeństwa: ${safeMarginMm} mm) – ograniczona przestrzeń na brim/skirt.`,
        })
      }
    }

    const smallestDimension = Math.min(dimensionsMm.x, dimensionsMm.y, dimensionsMm.z)
    if (smallestDimension < minWallThicknessMm) {
      warnings.push({
        code: 'THIN_GEOMETRY',
        severity: 'warning',
        message: `Najmniejszy wymiar modelu (${smallestDimension} mm) jest poniżej zalecanej minimalnej grubości ścianki (${minWallThicknessMm} mm) dla dyszy ${this.pricing.hardwareLimits.nozzleDiameterMm} mm.`,
      })
    }

    return {
      fitsBuildVolume,
      fitsAfterZRotation,
      buildVolumeOverflowMm,
      warnings,
    }
  }

  analyzeBufferGeometry(
    geometry: BufferGeometry,
    meta: { fileName?: string; fileSizeBytes?: number } = {},
  ): StlAnalysisResult {
    const position = geometry.getAttribute('position')
    if (!position || position.count < 3) {
      throw new StlPricingError(
        'INVALID_GEOMETRY',
        'Model 3D nie zawiera poprawnej siatki trójkątów.',
      )
    }

    const index = geometry.getIndex()
    const triangleCount = index ? Math.floor(index.count / 3) : Math.floor(position.count / 3)
    if (triangleCount <= 0) {
      throw new StlPricingError('INVALID_GEOMETRY', 'Model 3D nie zawiera żadnych trójkątów.')
    }

    // Reuse Vector3 instances across all triangles to avoid per-triangle allocations on large meshes.
    const v1 = new Vector3()
    const v2 = new Vector3()
    const v3 = new Vector3()
    const cross = new Vector3()
    const edge1 = new Vector3()
    const edge2 = new Vector3()

    let signedVolumeSum = 0
    let surfaceAreaMm2 = 0

    for (let t = 0; t < triangleCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2

      v1.fromBufferAttribute(position, i0)
      v2.fromBufferAttribute(position, i1)
      v3.fromBufferAttribute(position, i2)

      // Signed volume of tetrahedron: (1/6) * v1 · (v2 × v3)
      cross.crossVectors(v2, v3)
      signedVolumeSum += v1.dot(cross) / 6

      // Triangle surface area: 0.5 * ||(v2 - v1) × (v3 - v1)||
      edge1.subVectors(v2, v1)
      edge2.subVectors(v3, v1)
      cross.crossVectors(edge1, edge2)
      surfaceAreaMm2 += 0.5 * cross.length()
    }

    const volumeMm3 = Math.abs(signedVolumeSum)
    if (volumeMm3 <= 0 || !Number.isFinite(volumeMm3)) {
      throw new StlPricingError(
        'INVALID_GEOMETRY',
        'Obliczona objętość modelu wynosi 0 cm³. Sprawdź, czy siatka STL jest zamkniętą bryłą (manifold).',
      )
    }

    geometry.computeBoundingBox()
    const boundingBox = geometry.boundingBox
    if (!boundingBox) {
      throw new StlPricingError(
        'INVALID_GEOMETRY',
        'Nie udało się wyznaczyć wymiarów gabarytowych (BoundingBox) modelu.',
      )
    }
    const size = boundingBox.getSize(new Vector3())

    const dimensionsMm: Dimensions3D = {
      x: roundTo(size.x, 2),
      y: roundTo(size.y, 2),
      z: roundTo(size.z, 2),
    }

    const { fitsBuildVolume, fitsAfterZRotation, buildVolumeOverflowMm, warnings } =
      this.evaluateBuildVolumeFit(dimensionsMm)

    return {
      fileName: meta.fileName ?? 'model.stl',
      fileSizeBytes: meta.fileSizeBytes ?? 0,
      triangleCount,
      volumeMm3: roundTo(volumeMm3, 2),
      volumeCm3: roundTo(volumeMm3 / MM3_PER_CM3, 3),
      surfaceAreaMm2: roundTo(surfaceAreaMm2, 2),
      surfaceAreaCm2: roundTo(surfaceAreaMm2 / MM2_PER_CM2, 2),
      dimensionsMm,
      fitsBuildVolume,
      fitsAfterZRotation,
      buildVolumeOverflowMm,
      warnings,
    }
  }

  analyzeModelBuffer(buffer: ArrayBuffer, fileName = 'model.stl'): StlAnalysisResult {
    const geometry = this.parseModelBuffer(buffer, fileName)
    try {
      return this.analyzeBufferGeometry(geometry, {
        fileName,
        fileSizeBytes: buffer.byteLength,
      })
    } finally {
      geometry.dispose()
    }
  }

  async analyzeModelFile(file: File): Promise<StlAnalysisResult> {
    this.validateModelFile(file)
    const buffer = await file.arrayBuffer()
    return this.analyzeModelBuffer(buffer, file.name)
  }

  analyzeStlBuffer(buffer: ArrayBuffer, fileName = 'model.stl'): StlAnalysisResult {
    const geometry = this.parseStlBuffer(buffer)
    try {
      return this.analyzeBufferGeometry(geometry, {
        fileName,
        fileSizeBytes: buffer.byteLength,
      })
    } finally {
      geometry.dispose()
    }
  }

  async analyzeStlFile(file: File): Promise<StlAnalysisResult> {
    this.validateStlFile(file)
    const buffer = await file.arrayBuffer()
    return this.analyzeStlBuffer(buffer, file.name)
  }

  calculateQuoteFromAnalysis(
    analysis: StlAnalysisResult,
    options: PrintQuoteOptions,
  ): PrintQuoteResult {
    const material = this.getMaterialById(options.materialId)
    const color = this.resolveColor(material, options.colorId)
    const layerHeight = this.resolveLayerHeight(options.layerHeightId)
    const infill = this.resolveInfill(options.infillId)
    const quantity = this.validateQuantity(options.quantity)
    const needsSupports = options.needsSupports ?? false

    const engine = this.pricing.calculationEngine
    const totalVolumeCm3 = analysis.volumeMm3 / MM3_PER_CM3

    // Estimate shell volume from surface area and configured wall thickness, clamped to model volume.
    const estimatedShellVolumeCm3 =
      analysis.surfaceAreaMm2 > 0
        ? Math.min(totalVolumeCm3, (analysis.surfaceAreaMm2 * engine.defaultWallThicknessMm) / MM3_PER_CM3)
        : totalVolumeCm3 * engine.fallbackShellVolumeRatio

    const interiorVolumeCm3 = Math.max(0, totalVolumeCm3 - estimatedShellVolumeCm3)

    // Core formula: V_filament = (V_shell + V_interior * infill%) * wasteFactor * supportFactor
    const rawExtrudedVolumeCm3 = estimatedShellVolumeCm3 + interiorVolumeCm3 * infill.factor
    const supportMaterialMultiplier = needsSupports ? engine.supportMaterialFactor : 1
    const effectiveFilamentVolumeCm3 =
      rawExtrudedVolumeCm3 * engine.wasteFactor * supportMaterialMultiplier

    // Mass [g] = V_filament [cm³] * density [g/cm³]
    const filamentWeightGramsPerUnit = effectiveFilamentVolumeCm3 * material.density
    const totalFilamentWeightGrams = filamentWeightGramsPerUnit * quantity

    // Print time [h] scaled by layer height, material print difficulty, and optional supports.
    const printDifficultyFactorUsed = material.printDifficultyFactor ?? 1
    const supportTimeMultiplier = needsSupports ? engine.supportTimeFactor : 1
    const extrusionTimeHours =
      (effectiveFilamentVolumeCm3 / engine.baseExtrusionRateCm3PerHour) *
      layerHeight.timeMultiplier *
      printDifficultyFactorUsed *
      supportTimeMultiplier

    const estimatedPrintTimeHoursPerUnit = extrusionTimeHours + engine.warmupAndCalibrationHours
    const totalEstimatedPrintTimeHours = estimatedPrintTimeHoursPerUnit * quantity

    // Cost breakdown per Section 4 formula:
    // Price = (m_filament * pricePerKg + t_estimated * machineHourRate + setupFee [+ supportFee]) * quantity
    const machineHourRateUsed =
      material.machineHourRate ?? this.pricing.hourlyRates.defaultMachineHourRate

    const materialCostPerUnit = (filamentWeightGramsPerUnit / GRAMS_PER_KG) * material.pricePerKg
    const machineTimeCostPerUnit = estimatedPrintTimeHoursPerUnit * machineHourRateUsed
    const setupFeePerUnit = this.pricing.fees.setupFee
    const supportRemovalFeePerUnit = needsSupports ? this.pricing.fees.supportRemovalFee : 0

    const unitPriceBeforeDiscount =
      materialCostPerUnit + machineTimeCostPerUnit + setupFeePerUnit + supportRemovalFeePerUnit
    const subtotalBeforeDiscount = unitPriceBeforeDiscount * quantity

    const discountPercent = this.getQuantityDiscountPercent(quantity)
    const discountAmount = subtotalBeforeDiscount * (discountPercent / 100)
    const discountedTotal = subtotalBeforeDiscount - discountAmount

    const minOrderApplied = discountedTotal < this.pricing.fees.minOrderPrice
    const finalTotal = Math.max(discountedTotal, this.pricing.fees.minOrderPrice)

    const { totalNet, vatAmount, totalGross } = this.splitVat(finalTotal)

    const warnings: QuoteWarning[] = [...analysis.warnings]

    if (color && !color.available) {
      warnings.push({
        code: 'COLOR_UNAVAILABLE',
        severity: 'warning',
        message: `Kolor "${color.name}" dla materiału ${material.name} jest obecnie niedostępny na magazynie – możliwy wydłużony czas realizacji.`,
      })
    }

    const maxHorizontalDim = Math.max(analysis.dimensionsMm.x, analysis.dimensionsMm.y)
    if (
      material.id.toLowerCase() === 'asa' &&
      !this.pricing.hardwareLimits.hasEnclosure &&
      maxHorizontalDim >= ASA_WARPING_THRESHOLD_MM
    ) {
      warnings.push({
        code: 'OPEN_FRAME_ENCLOSURE_RISK',
        severity: 'warning',
        message: `Drukarka ${this.pricing.hardwareLimits.printerModel} nie posiada zamkniętej komory – wydruki z ASA powyżej ${ASA_WARPING_THRESHOLD_MM} mm mogą wymagać dodatkowego brima i indywidualnej weryfikacji DFM.`,
      })
    }

    return {
      analysis,
      material,
      color,
      layerHeight,
      infill,
      quantity,
      needsSupports,
      machineHourRateUsed,
      printDifficultyFactorUsed,
      shellVolumeCm3: roundTo(estimatedShellVolumeCm3, 3),
      interiorVolumeCm3: roundTo(interiorVolumeCm3, 3),
      effectiveFilamentVolumeCm3: roundTo(effectiveFilamentVolumeCm3, 3),
      filamentWeightGramsPerUnit: roundTo(filamentWeightGramsPerUnit, 2),
      totalFilamentWeightGrams: roundTo(totalFilamentWeightGrams, 2),
      estimatedPrintTimeHoursPerUnit: roundTo(estimatedPrintTimeHoursPerUnit, 2),
      totalEstimatedPrintTimeHours: roundTo(totalEstimatedPrintTimeHours, 2),
      breakdown: {
        materialCostPerUnit: roundTo(materialCostPerUnit, 2),
        machineTimeCostPerUnit: roundTo(machineTimeCostPerUnit, 2),
        setupFeePerUnit: roundTo(setupFeePerUnit, 2),
        supportRemovalFeePerUnit: roundTo(supportRemovalFeePerUnit, 2),
        unitPriceBeforeDiscount: roundTo(unitPriceBeforeDiscount, 2),
        subtotalBeforeDiscount: roundTo(subtotalBeforeDiscount, 2),
        discountPercent,
        discountAmount: roundTo(discountAmount, 2),
        totalNet,
        vatAmount,
        totalGross,
        minOrderApplied,
      },
      currency: this.pricing.currency,
      canBePrintedDirectly: analysis.fitsBuildVolume,
      warnings,
    }
  }

  calculateQuoteFromStlBuffer(
    buffer: ArrayBuffer,
    options: PrintQuoteOptions,
    fileName = 'model.stl',
  ): PrintQuoteResult {
    const analysis = this.analyzeStlBuffer(buffer, fileName)
    return this.calculateQuoteFromAnalysis(analysis, options)
  }

  async calculateQuoteFromStlFile(
    file: File,
    options: PrintQuoteOptions,
  ): Promise<PrintQuoteResult> {
    const analysis = await this.analyzeStlFile(file)
    return this.calculateQuoteFromAnalysis(analysis, options)
  }

  private resolveColor(material: MaterialWithId, colorId?: string): MaterialColor | null {
    if (!colorId) return null

    const color = material.colors.find((item) => item.id === colorId)
    if (!color) {
      throw new StlPricingError(
        'UNKNOWN_COLOR',
        `Nieznany kolor "${colorId}" dla materiału ${material.name}.`,
      )
    }

    return color
  }

  private resolveLayerHeight(layerHeightId: string): LayerHeightOption {
    const option = this.pricing.calculationEngine.layerHeights.find(
      (item) => item.id === layerHeightId,
    )
    if (!option) {
      throw new StlPricingError(
        'UNKNOWN_LAYER_HEIGHT',
        `Nieznana wysokość warstwy: "${layerHeightId}".`,
      )
    }

    return option
  }

  private resolveInfill(infillId: string): InfillOption {
    const option = this.pricing.calculationEngine.infillOptions.find((item) => item.id === infillId)
    if (!option) {
      throw new StlPricingError('UNKNOWN_INFILL', `Nieznana opcja wypełnienia: "${infillId}".`)
    }

    return option
  }

  private validateQuantity(quantity: number): number {
    const { maxQuantityPerOrder } = this.pricing.hardwareLimits
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantityPerOrder) {
      throw new StlPricingError(
        'INVALID_QUANTITY',
        `Liczba sztuk musi być liczbą całkowitą z zakresu od 1 do ${maxQuantityPerOrder}.`,
      )
    }

    return quantity
  }

  private getQuantityDiscountPercent(quantity: number): number {
    const matchingTier = this.pricing.calculationEngine.quantityDiscounts.find(
      (tier) => quantity >= tier.minQty && (tier.maxQty === null || quantity <= tier.maxQty),
    )

    return matchingTier?.discountPercent ?? 0
  }

  private splitVat(amount: number): { totalNet: number; vatAmount: number; totalGross: number } {
    const { vatRate, priceIncludesVat } = this.pricing

    if (priceIncludesVat) {
      const totalGross = roundTo(amount, 2)
      const totalNet = roundTo(totalGross / (1 + vatRate), 2)
      const vatAmount = roundTo(totalGross - totalNet, 2)
      return { totalNet, vatAmount, totalGross }
    }

    const totalNet = roundTo(amount, 2)
    const vatAmount = roundTo(totalNet * vatRate, 2)
    const totalGross = roundTo(totalNet + vatAmount, 2)
    return { totalNet, vatAmount, totalGross }
  }
}

export const stlPricingService = new StlPricingService()
