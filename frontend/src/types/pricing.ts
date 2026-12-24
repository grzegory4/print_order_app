export interface MaterialColor {
  id: string
  name: string
  hex: string
  available: boolean
}

export interface MaterialConfig {
  name: string
  density: number
  pricePerKg: number
  machineHourRate?: number
  description: string
  colors: MaterialColor[]
  printDifficultyFactor?: number
}

export type MaterialsCatalog = Record<string, MaterialConfig>

export interface MaterialWithId extends MaterialConfig {
  id: string
}

export interface Dimensions3D {
  x: number
  y: number
  z: number
}

export interface HardwareLimits {
  printerModel: string
  technology: string
  firmware: string
  hasEnclosure: boolean
  buildVolumeMm: Dimensions3D
  safeMarginMm: number
  nozzleDiameterMm: number
  filamentDiameterMm: number
  minWallThicknessMm: number
  maxNozzleTempC: number
  maxBedTempC: number
  recommendedPrintSpeedMmS: number
  maxPrintSpeedMmS: number
  maxFileSizeMb: number
  supportedFileExtensions: string[]
  maxQuantityPerOrder: number
}

export interface HourlyRates {
  defaultMachineHourRate: number
  operatorHourRate: number
  cadDesignHourRate: number
  reverseEngineeringHourRate: number
  electricityCostPerHour: number
}

export interface PricingFees {
  setupFee: number
  minOrderPrice: number
  supportRemovalFee: number
}

export interface LayerHeightOption {
  id: string
  valueMm: number
  label: string
  description: string
  timeMultiplier: number
}

export interface InfillOption {
  id: string
  percent: number
  factor: number
  label: string
  description: string
}

export interface QuantityDiscount {
  minQty: number
  maxQty: number | null
  discountPercent: number
}

export interface CalculationEngineConfig {
  defaultWallThicknessMm: number
  perimeterCount: number
  topBottomLayers: number
  fallbackShellVolumeRatio: number
  wasteFactor: number
  baseExtrusionRateCm3PerHour: number
  warmupAndCalibrationHours: number
  supportMaterialFactor: number
  supportTimeFactor: number
  layerHeights: LayerHeightOption[]
  infillOptions: InfillOption[]
  quantityDiscounts: QuantityDiscount[]
}

export interface CadDesignTier {
  id: string
  level: number
  label: string
  description: string
  estimatedHours: {
    min: number
    max: number
  }
  priceRangePln: {
    min: number
    max: number
  }
}

export interface PricingConfig {
  currency: string
  vatRate: number
  priceIncludesVat: boolean
  hardwareLimits: HardwareLimits
  hourlyRates: HourlyRates
  fees: PricingFees
  calculationEngine: CalculationEngineConfig
  cadDesignTiers: CadDesignTier[]
}

export type QuoteWarningCode =
  | 'BUILD_VOLUME_EXCEEDED'
  | 'TIGHT_BED_MARGIN'
  | 'THIN_GEOMETRY'
  | 'OPEN_FRAME_ENCLOSURE_RISK'
  | 'COLOR_UNAVAILABLE'

export interface QuoteWarning {
  code: QuoteWarningCode
  severity: 'warning' | 'error'
  message: string
}

export interface StlAnalysisResult {
  fileName: string
  fileSizeBytes: number
  triangleCount: number
  volumeMm3: number
  volumeCm3: number
  surfaceAreaMm2: number
  surfaceAreaCm2: number
  dimensionsMm: Dimensions3D
  fitsBuildVolume: boolean
  fitsAfterZRotation: boolean
  buildVolumeOverflowMm: Dimensions3D
  warnings: QuoteWarning[]
}

export interface PrintQuoteOptions {
  materialId: string
  colorId?: string
  layerHeightId: string
  infillId: string
  quantity: number
  needsSupports?: boolean
}

export interface PrintQuoteBreakdown {
  materialCostPerUnit: number
  machineTimeCostPerUnit: number
  setupFeePerUnit: number
  supportRemovalFeePerUnit: number
  unitPriceBeforeDiscount: number
  subtotalBeforeDiscount: number
  discountPercent: number
  discountAmount: number
  totalNet: number
  vatAmount: number
  totalGross: number
  minOrderApplied: boolean
}

export interface PrintQuoteResult {
  analysis: StlAnalysisResult
  material: MaterialWithId
  color: MaterialColor | null
  layerHeight: LayerHeightOption
  infill: InfillOption
  quantity: number
  needsSupports: boolean
  machineHourRateUsed: number
  printDifficultyFactorUsed: number
  shellVolumeCm3: number
  interiorVolumeCm3: number
  effectiveFilamentVolumeCm3: number
  filamentWeightGramsPerUnit: number
  totalFilamentWeightGrams: number
  estimatedPrintTimeHoursPerUnit: number
  totalEstimatedPrintTimeHours: number
  breakdown: PrintQuoteBreakdown
  currency: string
  canBePrintedDirectly: boolean
  warnings: QuoteWarning[]
}
