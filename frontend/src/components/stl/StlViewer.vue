<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { BufferGeometry, Object3D } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {
  PhArrowsClockwise,
  PhArrowsOut,
  PhArrowsIn,
  PhBoundingBox,
  PhCloudArrowUp,
  PhCrosshair,
  PhCube,
  PhCubeFocus,
  PhEye,
  PhGridFour,
  PhPolygon,
  PhWarning,
  PhCheckCircle,
} from '@phosphor-icons/vue'
import type { Dimensions3D, HardwareLimits } from '@/types/pricing'
import type { SupportedModelFormat } from '@/workers/meshParser.worker'

export type ViewerDisplayMode = 'solid' | 'wireframe' | 'xray'
export type CameraPreset = 'iso' | 'front' | 'top' | 'side'

export interface ModelOrientationChangePayload {
  dimensionsMm: Dimensions3D
  isRotatedFromDefault: boolean
}

const props = withDefaults(
  defineProps<{
    geometry: BufferGeometry | null
    sourceFormat?: SupportedModelFormat
    hardwareLimits: HardwareLimits
    filamentColor?: string
    filamentColorName?: string
    materialId?: string
    colorId?: string
    fitsBuildVolume?: boolean
    hasTightMargin?: boolean
    isParsing?: boolean
  }>(),
  {
    sourceFormat: 'stl',
    filamentColor: '#ea580c',
    filamentColorName: 'Pomarańczowy',
    materialId: 'pla',
    colorId: '',
    fitsBuildVolume: true,
    hasTightMargin: false,
    isParsing: false,
  },
)

const emit = defineEmits<{
  'orientation-change': [payload: ModelOrientationChangePayload]
  'file-dropped': [file: File]
}>()

const containerRef = ref<HTMLDivElement | null>(null)
const canvasHostRef = ref<HTMLDivElement | null>(null)

const displayMode = ref<ViewerDisplayMode>('solid')
const showBuildVolume = ref(true)
const showModelBounds = ref(false)
const isFullscreen = ref(false)
const webglUnavailable = ref(false)
const currentDimensions = ref<Dimensions3D | null>(null)
const isRotatedFromDefault = ref(false)
const dragDepth = ref(0)
const isDragActive = computed(() => dragDepth.value > 0)

const hasModel = computed(() => props.geometry !== null)

const statusBadge = computed(() => {
  if (!hasModel.value) return null
  if (!props.fitsBuildVolume) {
    return {
      variant: 'error' as const,
      label: 'Przekracza pole robocze',
    }
  }
  if (props.hasTightMargin) {
    return {
      variant: 'warning' as const,
      label: 'Blisko krawędzi stołu',
    }
  }
  return {
    variant: 'ok' as const,
    label: 'Mieści się na stole',
  }
})

// Plain non-reactive Three.js instances to avoid Vue reactive proxy overhead.
let scene: Scene | null = null
let camera: PerspectiveCamera | null = null
let renderer: WebGLRenderer | null = null
let controls: OrbitControls | null = null
let resizeObserver: ResizeObserver | null = null
let animationFrameId: number | null = null

let buildPlateGroup: Group | null = null
let buildVolumeCage: LineSegments | null = null
let buildVolumeCageMaterial: LineBasicMaterial | null = null

let modelGroup: Group | null = null
let modelMesh: Mesh | null = null
let modelMaterial: MeshStandardMaterial | null = null
let wireframeOverlay: Mesh | null = null
let wireframeMaterial: MeshBasicMaterial | null = null
let modelBoundsHelper: LineSegments | null = null
let modelBoundsMaterial: LineBasicMaterial | null = null

const userRotationQuat = new Quaternion()
const baseRotationQuat = new Quaternion()

interface CameraTween {
  startPos: Vector3
  endPos: Vector3
  startTarget: Vector3
  endTarget: Vector3
  startTime: number
  durationMs: number
}
let activeCameraTween: CameraTween | null = null

function roundDim(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function disposeObjectResources(obj: Object3D): void {
  obj.traverse((child) => {
    if (child instanceof Mesh || child instanceof LineSegments) {
      child.geometry?.dispose()
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      for (const mat of materials) {
        if (!mat) continue
        if ('map' in mat && mat.map) {
          ;(mat.map as CanvasTexture).dispose()
        }
        mat.dispose()
      }
    }
  })
}

function createBuildPlateTexture(limits: HardwareLimits): CanvasTexture {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  const bedX = limits.buildVolumeMm.x
  const bedY = limits.buildVolumeMm.y
  const pxPerMmX = size / bedX
  const pxPerMmY = size / bedY

  // Dark PEI textured plate base
  const bgGrad = ctx.createLinearGradient(0, 0, size, size)
  bgGrad.addColorStop(0, '#1f2937')
  bgGrad.addColorStop(0.5, '#17202e')
  bgGrad.addColorStop(1, '#111827')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, size, size)

  // Subtle PEI micro-grain dots
  ctx.fillStyle = 'rgba(255, 255, 255, 0.018)'
  for (let y = 0; y < size; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < size; x += 8) {
      ctx.fillRect(x, y, 2, 2)
    }
  }

  // Minor grid every 10 mm
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let mm = 10; mm < bedX; mm += 10) {
    const x = Math.round(mm * pxPerMmX) + 0.5
    ctx.moveTo(x, 0)
    ctx.lineTo(x, size)
  }
  for (let mm = 10; mm < bedY; mm += 10) {
    const y = Math.round(mm * pxPerMmY) + 0.5
    ctx.moveTo(0, y)
    ctx.lineTo(size, y)
  }
  ctx.stroke()

  // Major grid every 50 mm from center
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  const halfX = bedX / 2
  const halfY = bedY / 2
  for (let offset = -Math.floor(halfX / 50) * 50; offset <= halfX; offset += 50) {
    const x = Math.round((halfX + offset) * pxPerMmX) + 0.5
    ctx.moveTo(x, 0)
    ctx.lineTo(x, size)
  }
  for (let offset = -Math.floor(halfY / 50) * 50; offset <= halfY; offset += 50) {
    const y = Math.round((halfY + offset) * pxPerMmY) + 0.5
    ctx.moveTo(0, y)
    ctx.lineTo(size, y)
  }
  ctx.stroke()

  // Center crosshair accent
  const cx = size / 2
  const cy = size / 2
  ctx.strokeStyle = 'rgba(234, 88, 12, 0.55)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx - 26, cy)
  ctx.lineTo(cx + 26, cy)
  ctx.moveTo(cx, cy - 26)
  ctx.lineTo(cx, cy + 26)
  ctx.stroke()

  // Safe margin dashed rectangle
  const marginX = limits.safeMarginMm * pxPerMmX
  const marginY = limits.safeMarginMm * pxPerMmY
  ctx.save()
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)'
  ctx.lineWidth = 2
  ctx.setLineDash([10, 8])
  ctx.strokeRect(marginX, marginY, size - marginX * 2, size - marginY * 2)
  ctx.restore()

  // Outer perimeter frame
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)'
  ctx.lineWidth = 4
  ctx.strokeRect(2, 2, size - 4, size - 4)

  // Front edge label & build plate specs
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)'
  ctx.font = '600 22px Inter, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillText(
    `▲ PRZÓD  ·  ${limits.printerModel.toUpperCase()}  ·  ${bedX} × ${bedY} × ${limits.buildVolumeMm.z} MM`,
    size / 2,
    size - marginY - 12,
  )

  // Coordinate legend in bottom-left corner
  ctx.font = '700 20px monospace'
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(248, 113, 113, 0.85)'
  ctx.fillText('X →', marginX + 16, size - marginY - 12)
  ctx.fillStyle = 'rgba(74, 222, 128, 0.85)'
  ctx.fillText('Y ↑', marginX + 16, size - marginY - 38)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  if (renderer) {
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  }
  texture.needsUpdate = true
  return texture
}

function buildPrinterStage(targetScene: Scene, limits: HardwareLimits): void {
  const { x: bedX, y: bedY, z: bedZ } = limits.buildVolumeMm
  const plateThickness = 4

  const stageGroup = new Group()
  stageGroup.name = 'printer-stage'

  // Textured top PEI plate surface (sits flush at y = 0)
  const plateTexture = createBuildPlateTexture(limits)
  const topPlaneGeo = new PlaneGeometry(bedX, bedY)
  topPlaneGeo.rotateX(-Math.PI / 2)
  const topPlaneMat = new MeshStandardMaterial({
    map: plateTexture,
    roughness: 0.82,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  })
  const topPlateMesh = new Mesh(topPlaneGeo, topPlaneMat)
  topPlateMesh.position.y = -0.02
  stageGroup.add(topPlateMesh)

  // Solid aluminum / steel bed slab underneath (slightly inset from y = -0.05 down to -plateThickness)
  const slabGeo = new BoxGeometry(bedX + 4, plateThickness, bedY + 4)
  const slabMat = new MeshStandardMaterial({
    color: new Color('#0f172a'),
    roughness: 0.65,
    metalness: 0.35,
  })
  const slabMesh = new Mesh(slabGeo, slabMat)
  slabMesh.position.y = -plateThickness / 2 - 0.08
  stageGroup.add(slabMesh)

  // Soft shadow receiver plane right on the bed surface
  const shadowPlaneGeo = new PlaneGeometry(bedX, bedY)
  shadowPlaneGeo.rotateX(-Math.PI / 2)
  const shadowPlaneMat = new ShadowMaterial({
    opacity: 0.28,
  })
  const shadowPlane = new Mesh(shadowPlaneGeo, shadowPlaneMat)
  shadowPlane.position.y = 0.04
  shadowPlane.receiveShadow = true
  stageGroup.add(shadowPlane)

  // Build volume wireframe cage (X × Z_height × Y_depth)
  const cageBox = new BoxGeometry(bedX, bedZ, bedY)
  const cageEdges = new EdgesGeometry(cageBox)
  cageBox.dispose()
  buildVolumeCageMaterial = new LineBasicMaterial({
    color: new Color('#64748b'),
    transparent: true,
    opacity: 0.3,
  })
  buildVolumeCage = new LineSegments(cageEdges, buildVolumeCageMaterial)
  buildVolumeCage.position.y = bedZ / 2
  buildVolumeCage.visible = showBuildVolume.value
  stageGroup.add(buildVolumeCage)

  // Subtle corner coordinate triad at front-left of the build plate
  const triadOrigin = new Vector3(-bedX / 2 - 8, 0.5, bedY / 2 + 8)
  const axisLen = 28
  const createAxisLine = (endOffset: Vector3, hexColor: string): LineSegments => {
    const geom = new BoxGeometry(
      Math.max(1.2, Math.abs(endOffset.x)),
      Math.max(1.2, Math.abs(endOffset.y)),
      Math.max(1.2, Math.abs(endOffset.z)),
    )
    const edges = new EdgesGeometry(geom)
    geom.dispose()
    const mat = new LineBasicMaterial({ color: new Color(hexColor) })
    const line = new LineSegments(edges, mat)
    line.position.copy(triadOrigin).addScaledVector(endOffset, 0.5)
    return line
  }
  stageGroup.add(createAxisLine(new Vector3(axisLen, 0, 0), '#ef4444')) // X
  stageGroup.add(createAxisLine(new Vector3(0, 0, -axisLen), '#22c55e')) // Y (bed depth)
  stageGroup.add(createAxisLine(new Vector3(0, axisLen, 0), '#3b82f6')) // Z (height)

  buildPlateGroup = stageGroup
  targetScene.add(stageGroup)
}

function getFilamentMaterialParams(): {
  roughness: number
  metalness: number
  transparent: boolean
  opacity: number
} {
  const matId = props.materialId.toLowerCase()
  const colorId = props.colorId.toLowerCase()

  if (colorId.includes('transparent')) {
    return { roughness: 0.22, metalness: 0.04, transparent: true, opacity: 0.72 }
  }
  if (matId === 'petg-cf' || colorId.includes('carbon') || colorId.includes('graphite')) {
    return { roughness: 0.74, metalness: 0.1, transparent: false, opacity: 1 }
  }
  if (matId === 'petg') {
    return { roughness: 0.34, metalness: 0.06, transparent: false, opacity: 1 }
  }
  if (matId === 'tpu') {
    return { roughness: 0.62, metalness: 0.02, transparent: false, opacity: 1 }
  }
  if (matId === 'asa') {
    return { roughness: 0.54, metalness: 0.04, transparent: false, opacity: 1 }
  }
  return { roughness: 0.48, metalness: 0.04, transparent: false, opacity: 1 }
}

function updateModelMaterialAppearance(): void {
  if (!modelMaterial) return

  const params = getFilamentMaterialParams()
  const color = new Color(props.filamentColor || '#ea580c')

  modelMaterial.color.copy(color)
  modelMaterial.roughness = params.roughness
  modelMaterial.metalness = params.metalness

  if (displayMode.value === 'xray') {
    modelMaterial.transparent = true
    modelMaterial.opacity = 0.42
    modelMaterial.depthWrite = false
    modelMaterial.side = DoubleSide
  } else {
    modelMaterial.transparent = params.transparent
    modelMaterial.opacity = params.opacity
    modelMaterial.depthWrite = !params.transparent
    modelMaterial.side = DoubleSide
  }

  modelMaterial.needsUpdate = true

  if (wireframeOverlay && wireframeMaterial) {
    wireframeOverlay.visible = displayMode.value === 'wireframe' || displayMode.value === 'xray'
    // Choose a legible wireframe contrast based on filament luminance
    const luminance = 0.299 * color.r + 0.587 * color.g + 0.114 * color.b
    wireframeMaterial.color.set(luminance > 0.45 ? '#0f172a' : '#f8fafc')
    wireframeMaterial.opacity = displayMode.value === 'wireframe' ? 0.38 : 0.22
    wireframeMaterial.needsUpdate = true
  }
}

function updateBuildVolumeCageAppearance(): void {
  if (!buildVolumeCage || !buildVolumeCageMaterial) return

  buildVolumeCage.visible = showBuildVolume.value || (hasModel.value && !props.fitsBuildVolume)

  if (hasModel.value && !props.fitsBuildVolume) {
    buildVolumeCageMaterial.color.set('#dc2626')
    buildVolumeCageMaterial.opacity = 0.82
  } else if (hasModel.value && props.hasTightMargin) {
    buildVolumeCageMaterial.color.set('#d97706')
    buildVolumeCageMaterial.opacity = 0.5
  } else {
    buildVolumeCageMaterial.color.set('#64748b')
    buildVolumeCageMaterial.opacity = 0.28
  }
  buildVolumeCageMaterial.needsUpdate = true

  if (modelBoundsMaterial) {
    modelBoundsMaterial.color.set(props.fitsBuildVolume ? '#ea580c' : '#dc2626')
    modelBoundsMaterial.needsUpdate = true
  }
}

function rebuildModelBoundsHelper(box: Box3): void {
  if (!scene) return

  if (modelBoundsHelper) {
    scene.remove(modelBoundsHelper)
    modelBoundsHelper.geometry.dispose()
    modelBoundsHelper = null
  }

  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())

  const boxGeo = new BoxGeometry(size.x, size.y, size.z)
  const edges = new EdgesGeometry(boxGeo)
  boxGeo.dispose()

  if (!modelBoundsMaterial) {
    modelBoundsMaterial = new LineBasicMaterial({
      color: new Color(props.fitsBuildVolume ? '#ea580c' : '#dc2626'),
      transparent: true,
      opacity: 0.85,
    })
  } else {
    modelBoundsMaterial.color.set(props.fitsBuildVolume ? '#ea580c' : '#dc2626')
  }

  modelBoundsHelper = new LineSegments(edges, modelBoundsMaterial)
  modelBoundsHelper.position.copy(center)
  modelBoundsHelper.visible = showModelBounds.value
  scene.add(modelBoundsHelper)
}

function applyOrientationAndDropToBed(emitUpdate = true): void {
  if (!modelGroup || !modelMesh) return

  const combinedQuat = userRotationQuat.clone().multiply(baseRotationQuat)
  modelMesh.quaternion.copy(combinedQuat)
  modelMesh.position.set(0, 0, 0)
  modelGroup.position.set(0, 0, 0)
  modelGroup.updateMatrixWorld(true)

  const box = new Box3().setFromObject(modelMesh)
  const center = box.getCenter(new Vector3())
  const size = box.getSize(new Vector3())

  // Center on build plate (X, Z) and drop flush onto y = 0
  modelGroup.position.set(-center.x, -box.min.y, -center.z)
  modelGroup.updateMatrixWorld(true)

  const seatedBox = new Box3().setFromObject(modelMesh)
  rebuildModelBoundsHelper(seatedBox)

  // Map Scene coordinates back to FDM printer coordinates (X: bed width, Y: bed depth, Z: height)
  const dims: Dimensions3D = {
    x: roundDim(size.x),
    y: roundDim(size.z),
    z: roundDim(size.y),
  }
  currentDimensions.value = dims

  if (emitUpdate) {
    emit('orientation-change', {
      dimensionsMm: dims,
      isRotatedFromDefault: isRotatedFromDefault.value,
    })
  }
}

function clearCurrentModel(): void {
  if (modelGroup && scene) {
    scene.remove(modelGroup)
    disposeObjectResources(modelGroup)
    modelGroup = null
    modelMesh = null
    modelMaterial = null
    wireframeOverlay = null
    wireframeMaterial = null
  }
  if (modelBoundsHelper && scene) {
    scene.remove(modelBoundsHelper)
    modelBoundsHelper.geometry.dispose()
    modelBoundsHelper = null
  }
  currentDimensions.value = null
  isRotatedFromDefault.value = false
  userRotationQuat.identity()
  baseRotationQuat.identity()
}

function loadGeometryIntoScene(geometry: BufferGeometry | null): void {
  if (!scene) return

  clearCurrentModel()

  if (!geometry) {
    updateBuildVolumeCageAppearance()
    setCameraPreset('iso', true)
    return
  }

  const displayGeometry = geometry.clone()
  displayGeometry.computeBoundingBox()
  if (displayGeometry.boundingBox) {
    const center = displayGeometry.boundingBox.getCenter(new Vector3())
    displayGeometry.translate(-center.x, -center.y, -center.z)
  }
  if (!displayGeometry.getAttribute('normal')) {
    displayGeometry.computeVertexNormals()
  }

  // STL files follow Z-up CAD convention; rotate -90° around X into Three.js Y-up space.
  baseRotationQuat.identity()
  if (props.sourceFormat === 'stl') {
    baseRotationQuat.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
  }
  userRotationQuat.identity()
  isRotatedFromDefault.value = false

  modelMaterial = new MeshStandardMaterial({
    color: new Color(props.filamentColor || '#ea580c'),
    roughness: 0.48,
    metalness: 0.04,
    side: DoubleSide,
  })

  modelMesh = new Mesh(displayGeometry, modelMaterial)
  modelMesh.castShadow = true
  modelMesh.receiveShadow = true

  wireframeMaterial = new MeshBasicMaterial({
    color: new Color('#0f172a'),
    wireframe: true,
    transparent: true,
    opacity: 0.35,
  })
  wireframeOverlay = new Mesh(displayGeometry, wireframeMaterial)
  wireframeOverlay.visible = false
  modelMesh.add(wireframeOverlay)

  modelGroup = new Group()
  modelGroup.name = 'uploaded-model'
  modelGroup.add(modelMesh)
  scene.add(modelGroup)

  updateModelMaterialAppearance()
  applyOrientationAndDropToBed(true)
  updateBuildVolumeCageAppearance()
  fitCameraToCurrentTarget(true)
}

function startCameraTween(targetPos: Vector3, targetLookAt: Vector3, animate = true): void {
  if (!camera || !controls) return

  if (!animate) {
    activeCameraTween = null
    camera.position.copy(targetPos)
    controls.target.copy(targetLookAt)
    controls.update()
    return
  }

  activeCameraTween = {
    startPos: camera.position.clone(),
    endPos: targetPos.clone(),
    startTarget: controls.target.clone(),
    endTarget: targetLookAt.clone(),
    startTime: performance.now(),
    durationMs: 280,
  }
}

function getFocusMetrics(): { target: Vector3; distance: number } {
  const { x: bedX, y: bedY } = props.hardwareLimits.buildVolumeMm

  if (modelMesh && modelGroup) {
    const box = new Box3().setFromObject(modelMesh)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    const maxDim = Math.max(size.x, size.y, size.z, 45)
    const fovRad = ((camera?.fov ?? 42) * Math.PI) / 180
    const fitDistance = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.85
    const clampedDistance = Math.min(Math.max(fitDistance, 90), 680)
    return {
      target: new Vector3(0, Math.max(center.y * 0.85, 10), 0),
      distance: clampedDistance,
    }
  }

  const bedSpan = Math.max(bedX, bedY)
  return {
    target: new Vector3(0, 28, 0),
    distance: bedSpan * 1.55,
  }
}

function setCameraPreset(preset: CameraPreset, animate = true): void {
  const { target, distance } = getFocusMetrics()
  const direction = new Vector3()

  switch (preset) {
    case 'front':
      direction.set(0, 0.22, 1).normalize()
      break
    case 'top':
      direction.set(0, 1, 0.04).normalize()
      break
    case 'side':
      direction.set(1, 0.22, 0).normalize()
      break
    case 'iso':
    default:
      direction.set(0.72, 0.56, 0.78).normalize()
      break
  }

  const nextPos = target.clone().addScaledVector(direction, distance)
  startCameraTween(nextPos, target, animate)
}

function fitCameraToCurrentTarget(animate = true): void {
  setCameraPreset('iso', animate)
}

function rotateModel90(axis: 'x' | 'y' | 'z'): void {
  if (!modelMesh) return

  // Map user-facing FDM axes (X: width, Y: depth, Z: height) to Three.js scene axes
  const sceneAxis =
    axis === 'x'
      ? new Vector3(1, 0, 0)
      : axis === 'y'
        ? new Vector3(0, 0, -1)
        : new Vector3(0, 1, 0)

  const step = new Quaternion().setFromAxisAngle(sceneAxis, Math.PI / 2)
  userRotationQuat.premultiply(step)
  isRotatedFromDefault.value = true

  applyOrientationAndDropToBed(true)
  updateBuildVolumeCageAppearance()
}

function resetModelOrientation(): void {
  if (!modelMesh) return
  userRotationQuat.identity()
  isRotatedFromDefault.value = false
  applyOrientationAndDropToBed(true)
  updateBuildVolumeCageAppearance()
  fitCameraToCurrentTarget(true)
}

function initThreeScene(): void {
  const host = canvasHostRef.value
  if (!host) return

  const width = host.clientWidth || 640
  const height = host.clientHeight || 420

  try {
    renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
  } catch {
    webglUnavailable.value = true
    return
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(width, height)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = SRGBColorSpace

  host.innerHTML = ''
  host.appendChild(renderer.domElement)

  scene = new Scene()

  camera = new PerspectiveCamera(42, width / height, 1, 3000)

  // Balanced 3-point studio lighting so both matte black and bright white filaments read cleanly
  const ambientLight = new AmbientLight(0xffffff, 0.42)
  scene.add(ambientLight)

  const hemiLight = new HemisphereLight(0xf8fafc, 0x94a3b8, 0.72)
  hemiLight.position.set(0, 400, 0)
  scene.add(hemiLight)

  const keyLight = new DirectionalLight(0xffffff, 1.35)
  keyLight.position.set(190, 320, 220)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.width = 1024
  keyLight.shadow.mapSize.height = 1024
  keyLight.shadow.camera.near = 40
  keyLight.shadow.camera.far = 900
  const shadowHalfExtent = Math.max(
    props.hardwareLimits.buildVolumeMm.x,
    props.hardwareLimits.buildVolumeMm.y,
  ) * 0.8
  keyLight.shadow.camera.left = -shadowHalfExtent
  keyLight.shadow.camera.right = shadowHalfExtent
  keyLight.shadow.camera.top = shadowHalfExtent
  keyLight.shadow.camera.bottom = -shadowHalfExtent
  keyLight.shadow.bias = -0.0004
  scene.add(keyLight)

  const fillLight = new DirectionalLight(0xe0f2fe, 0.55)
  fillLight.position.set(-220, 150, -140)
  scene.add(fillLight)

  const rimLight = new DirectionalLight(0xfff7ed, 0.45)
  rimLight.position.set(-120, 240, 260)
  scene.add(rimLight)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.rotateSpeed = 0.8
  controls.zoomSpeed = 1.0
  controls.panSpeed = 0.75
  controls.minDistance = 40
  controls.maxDistance = 1200
  controls.maxPolarAngle = Math.PI * 0.88 // Allow looking slightly beneath bed for overhang checks
  controls.addEventListener('start', () => {
    activeCameraTween = null
  })

  buildPrinterStage(scene, props.hardwareLimits)
  setCameraPreset('iso', false)

  if (props.geometry) {
    loadGeometryIntoScene(props.geometry)
  }

  resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0]
    if (!entry || !renderer || !camera) return
    const nextWidth = Math.max(1, Math.floor(entry.contentRect.width))
    const nextHeight = Math.max(1, Math.floor(entry.contentRect.height))
    camera.aspect = nextWidth / nextHeight
    camera.updateProjectionMatrix()
    renderer.setSize(nextWidth, nextHeight)
  })
  resizeObserver.observe(host)

  const animateLoop = (now: number): void => {
    animationFrameId = window.requestAnimationFrame(animateLoop)

    if (activeCameraTween && camera && controls) {
      const elapsed = now - activeCameraTween.startTime
      const t = Math.min(1, elapsed / activeCameraTween.durationMs)
      // Smooth ease-out cubic
      const eased = 1 - (1 - t) ** 3
      camera.position.lerpVectors(activeCameraTween.startPos, activeCameraTween.endPos, eased)
      controls.target.lerpVectors(
        activeCameraTween.startTarget,
        activeCameraTween.endTarget,
        eased,
      )
      if (t >= 1) {
        activeCameraTween = null
      }
    }

    controls?.update()
    if (renderer && scene && camera) {
      renderer.render(scene, camera)
    }
  }

  animationFrameId = window.requestAnimationFrame(animateLoop)
}

async function toggleFullscreen(): Promise<void> {
  const container = containerRef.value
  if (!container) return

  try {
    if (!document.fullscreenElement) {
      await container.requestFullscreen()
    } else {
      await document.exitFullscreen()
    }
  } catch {
    // Ignore if browser disallows fullscreen in current context
  }
}

function handleFullscreenChange(): void {
  isFullscreen.value = document.fullscreenElement === containerRef.value
}

function hasFilesPayload(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

function handleDragEnter(event: DragEvent): void {
  if (!hasFilesPayload(event)) return
  event.preventDefault()
  dragDepth.value += 1
}

function handleDragOver(event: DragEvent): void {
  if (!hasFilesPayload(event)) return
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy'
  }
}

function handleDragLeave(event: DragEvent): void {
  if (!hasFilesPayload(event)) return
  event.preventDefault()
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

function handleDrop(event: DragEvent): void {
  if (!hasFilesPayload(event)) return
  event.preventDefault()
  dragDepth.value = 0
  if (props.isParsing) return

  const files = event.dataTransfer?.files
  if (!files || files.length === 0) return

  const lowerExts = props.hardwareLimits.supportedFileExtensions.map((ext) => ext.toLowerCase())
  const preferredFile =
    Array.from(files).find((candidate) =>
      lowerExts.some((ext) => candidate.name.toLowerCase().endsWith(ext)),
    ) ?? files[0]

  if (preferredFile) {
    emit('file-dropped', preferredFile)
  }
}

watch(
  () => props.geometry,
  (nextGeometry) => {
    loadGeometryIntoScene(nextGeometry)
  },
)

watch(
  () => [props.filamentColor, props.materialId, props.colorId, displayMode.value],
  () => {
    updateModelMaterialAppearance()
  },
)

watch(
  () => [showBuildVolume.value, props.fitsBuildVolume, props.hasTightMargin, hasModel.value],
  () => {
    updateBuildVolumeCageAppearance()
  },
)

watch(showModelBounds, (visible) => {
  if (modelBoundsHelper) {
    modelBoundsHelper.visible = visible
  }
})

onMounted(() => {
  initThreeScene()
  document.addEventListener('fullscreenchange', handleFullscreenChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', handleFullscreenChange)

  if (animationFrameId !== null) {
    window.cancelAnimationFrame(animationFrameId)
    animationFrameId = null
  }

  resizeObserver?.disconnect()
  resizeObserver = null

  clearCurrentModel()
  modelBoundsMaterial?.dispose()
  modelBoundsMaterial = null

  if (buildPlateGroup && scene) {
    scene.remove(buildPlateGroup)
    disposeObjectResources(buildPlateGroup)
    buildPlateGroup = null
    buildVolumeCage = null
    buildVolumeCageMaterial = null
  }

  controls?.dispose()
  controls = null

  renderer?.dispose()
  renderer = null
  scene = null
  camera = null
})
</script>

<template>
  <div
    ref="containerRef"
    class="viewer-card"
    :class="{ 'is-fullscreen': isFullscreen, 'is-drag-active': isDragActive }"
    @dragenter="handleDragEnter"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <!-- Top bar: title + status + camera presets -->
    <div class="viewer-topbar">
      <div class="viewer-title-group">
        <span class="viewer-label">
          <PhCubeFocus :size="18" weight="duotone" aria-hidden="true" />
          <span>Podgląd 3D</span>
        </span>
        <span class="printer-chip">
          {{ hardwareLimits.printerModel }} · {{ hardwareLimits.buildVolumeMm.x }}×{{
            hardwareLimits.buildVolumeMm.y
          }}×{{ hardwareLimits.buildVolumeMm.z }} mm
        </span>
      </div>

      <div class="viewer-camera-controls" role="group" aria-label="Widoki kamery">
        <button
          type="button"
          class="tool-btn"
          title="Widok izometryczny"
          @click="setCameraPreset('iso')"
        >
          Iso
        </button>
        <button
          type="button"
          class="tool-btn"
          title="Widok z przodu"
          @click="setCameraPreset('front')"
        >
          Przód
        </button>
        <button
          type="button"
          class="tool-btn"
          title="Widok z góry"
          @click="setCameraPreset('top')"
        >
          Góra
        </button>
        <button
          type="button"
          class="tool-btn"
          title="Widok z boku"
          @click="setCameraPreset('side')"
        >
          Bok
        </button>
        <button
          type="button"
          class="tool-btn tool-btn-icon"
          title="Dopasuj widok"
          aria-label="Dopasuj widok kamery"
          @click="fitCameraToCurrentTarget()"
        >
          <PhCrosshair :size="16" weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="tool-btn tool-btn-icon"
          :title="isFullscreen ? 'Wyjdź z pełnego ekranu' : 'Pełny ekran'"
          :aria-label="isFullscreen ? 'Wyjdź z pełnego ekranu' : 'Pełny ekran'"
          @click="toggleFullscreen"
        >
          <PhArrowsIn v-if="isFullscreen" :size="16" weight="bold" aria-hidden="true" />
          <PhArrowsOut v-else :size="16" weight="bold" aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- 3D Viewport Stage -->
    <div class="viewer-stage">
      <div v-if="webglUnavailable" class="webgl-fallback" role="alert">
        <PhWarning :size="28" weight="duotone" aria-hidden="true" />
        <p>Twoja przeglądarka nie obsługuje akceleracji WebGL wymaganej do podglądu 3D.</p>
      </div>

      <div ref="canvasHostRef" class="canvas-host" aria-label="Interaktywna scena 3D modelu" />

      <!-- Top-left HUD status badge -->
      <div v-if="statusBadge" class="hud-top-left">
        <span class="status-pill" :class="`status-${statusBadge.variant}`">
          <PhCheckCircle
            v-if="statusBadge.variant === 'ok'"
            :size="15"
            weight="fill"
            aria-hidden="true"
          />
          <PhWarning v-else :size="15" weight="fill" aria-hidden="true" />
          <span>{{ statusBadge.label }}</span>
        </span>
      </div>

      <!-- Top-right HUD active filament indicator -->
      <div v-if="hasModel" class="hud-top-right">
        <span class="filament-pill" :title="`Podgląd koloru: ${filamentColorName}`">
          <span class="filament-swatch" :style="{ backgroundColor: filamentColor }" />
          <span>{{ filamentColorName }}</span>
        </span>
      </div>

      <!-- Empty stage subtle hint (non-blocking so user can still orbit the empty build plate) -->
      <div v-if="!hasModel && !isParsing && !webglUnavailable" class="empty-stage-badge">
        <PhCube :size="18" weight="duotone" aria-hidden="true" />
        <span>Stół roboczy gotowy — przeciągnij plik <code>.stl</code> lub <code>.obj</code> tutaj</span>
      </div>

      <!-- Bottom-left live dimensions readout -->
      <div v-if="currentDimensions" class="hud-bottom-left">
        <div class="dims-pill" aria-label="Wymiary modelu na stole roboczym">
          <span><strong class="axis-x">X</strong> {{ currentDimensions.x }}</span>
          <span class="dims-sep">×</span>
          <span><strong class="axis-y">Y</strong> {{ currentDimensions.y }}</span>
          <span class="dims-sep">×</span>
          <span><strong class="axis-z">Z</strong> {{ currentDimensions.z }} mm</span>
        </div>
      </div>

      <!-- Bottom-right controls hint -->
      <div class="hud-bottom-right" aria-hidden="true">
        <span>LPM: obrót · PPM: przesuwanie · Rolka: zoom</span>
      </div>

      <!-- Drag-and-drop directly onto 3D viewport overlay -->
      <div v-if="isDragActive" class="viewer-drop-overlay" aria-hidden="true">
        <div class="viewer-drop-card">
          <PhCloudArrowUp :size="30" weight="duotone" />
          <strong>Upuść plik 3D na stół roboczy</strong>
          <span>Obsługiwane formaty: .STL, .OBJ</span>
        </div>
      </div>
    </div>

    <!-- Bottom toolbar: shading modes, overlays & 90° orientation controls -->
    <div class="viewer-toolbar">
      <div class="toolbar-group" role="group" aria-label="Tryb renderowania">
        <span class="toolbar-label">Widok</span>
        <div class="segmented-control">
          <button
            type="button"
            class="seg-btn"
            :class="{ 'is-active': displayMode === 'solid' }"
            @click="displayMode = 'solid'"
          >
            <PhCube :size="14" weight="duotone" aria-hidden="true" />
            <span>Bryła</span>
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ 'is-active': displayMode === 'wireframe' }"
            @click="displayMode = 'wireframe'"
          >
            <PhPolygon :size="14" weight="duotone" aria-hidden="true" />
            <span>Siatka</span>
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ 'is-active': displayMode === 'xray' }"
            @click="displayMode = 'xray'"
          >
            <PhEye :size="14" weight="duotone" aria-hidden="true" />
            <span>X-Ray</span>
          </button>
        </div>

        <button
          type="button"
          class="toggle-chip"
          :class="{ 'is-active': showBuildVolume }"
          :aria-pressed="showBuildVolume"
          title="Pokaż lub ukryj klatkę pola roboczego drukarki"
          @click="showBuildVolume = !showBuildVolume"
        >
          <PhGridFour :size="14" weight="duotone" aria-hidden="true" />
          <span>Pole robocze</span>
        </button>

        <button
          type="button"
          class="toggle-chip"
          :class="{ 'is-active': showModelBounds }"
          :disabled="!hasModel"
          :aria-pressed="showModelBounds"
          title="Pokaż obrys gabarytowy (Bounding Box) modelu"
          @click="showModelBounds = !showModelBounds"
        >
          <PhBoundingBox :size="14" weight="duotone" aria-hidden="true" />
          <span>Obrys</span>
        </button>
      </div>

      <div class="toolbar-group" role="group" aria-label="Orientacja modelu na stole">
        <span class="toolbar-label">Obrót 90°</span>
        <div class="rotate-controls">
          <button
            type="button"
            class="tool-btn axis-btn"
            :disabled="!hasModel"
            title="Obróć model o 90° wokół osi X"
            @click="rotateModel90('x')"
          >
            <span class="axis-dot axis-dot-x" />
            <span>X</span>
          </button>
          <button
            type="button"
            class="tool-btn axis-btn"
            :disabled="!hasModel"
            title="Obróć model o 90° wokół osi Y"
            @click="rotateModel90('y')"
          >
            <span class="axis-dot axis-dot-y" />
            <span>Y</span>
          </button>
          <button
            type="button"
            class="tool-btn axis-btn"
            :disabled="!hasModel"
            title="Obróć model o 90° wokół osi Z"
            @click="rotateModel90('z')"
          >
            <span class="axis-dot axis-dot-z" />
            <span>Z</span>
          </button>
          <button
            type="button"
            class="tool-btn tool-btn-icon"
            :disabled="!hasModel || !isRotatedFromDefault"
            title="Przywróć domyślną orientację modelu"
            aria-label="Przywróć domyślną orientację modelu"
            @click="resetModelOrientation"
          >
            <PhArrowsClockwise :size="15" weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.viewer-card {
  display: flex;
  flex-direction: column;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
  transition:
    border-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.viewer-card.is-drag-active {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 4px rgb(234 88 12 / 0.14);
}

.viewer-card.is-fullscreen {
  border-radius: 0;
  border: none;
  height: 100vh;
}

/* Top bar */
.viewer-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  background-color: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.viewer-title-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.viewer-label {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.printer-chip {
  padding: 0.18rem 0.55rem;
  border-radius: var(--radius-full);
  background-color: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--color-text-secondary);
}

.viewer-camera-controls {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

/* Stage */
.viewer-stage {
  position: relative;
  width: 100%;
  height: 460px;
  background: radial-gradient(circle at 50% 35%, #f4f7fb 0%, #e4ebf4 58%, #d4dfec 100%);
  overflow: hidden;
  user-select: none;
}

.viewer-card.is-fullscreen .viewer-stage {
  flex: 1;
  height: auto;
}

.canvas-host {
  width: 100%;
  height: 100%;
  cursor: grab;
}

.canvas-host:active {
  cursor: grabbing;
}

.canvas-host :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
}

.webgl-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-6);
  text-align: center;
  color: var(--color-error-text);
  background-color: var(--color-error-bg);
}

/* HUD Overlays */
.hud-top-left,
.hud-top-right,
.hud-bottom-left,
.hud-bottom-right {
  position: absolute;
  z-index: 4;
  pointer-events: none;
}

.hud-top-left {
  top: var(--space-3);
  left: var(--space-3);
}

.hud-top-right {
  top: var(--space-3);
  right: var(--space-3);
}

.hud-bottom-left {
  bottom: var(--space-3);
  left: var(--space-3);
}

.hud-bottom-right {
  bottom: var(--space-3);
  right: var(--space-3);
  padding: 0.28rem 0.6rem;
  border-radius: var(--radius-sm);
  background-color: rgb(15 23 42 / 0.62);
  backdrop-filter: blur(6px);
  color: rgb(241 245 249 / 0.9);
  font-size: 0.72rem;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.32rem 0.7rem;
  border-radius: var(--radius-full);
  font-size: 0.78rem;
  font-weight: 600;
  backdrop-filter: blur(8px);
  box-shadow: var(--shadow-sm);
}

.status-ok {
  background-color: rgb(240 253 244 / 0.92);
  border: 1px solid rgb(22 163 74 / 0.32);
  color: #15803d;
}

.status-warning {
  background-color: rgb(255 251 235 / 0.94);
  border: 1px solid rgb(217 119 6 / 0.35);
  color: var(--color-warning-text);
}

.status-error {
  background-color: rgb(254 242 242 / 0.95);
  border: 1px solid rgb(220 38 38 / 0.4);
  color: var(--color-error-text);
}

.filament-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.65rem;
  border-radius: var(--radius-full);
  background-color: rgb(255 255 255 / 0.86);
  border: 1px solid rgb(15 23 42 / 0.12);
  backdrop-filter: blur(8px);
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text-primary);
  box-shadow: var(--shadow-sm);
}

.filament-swatch {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid rgb(15 23 42 / 0.25);
  flex-shrink: 0;
}

.dims-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.32rem 0.7rem;
  border-radius: var(--radius-sm);
  background-color: rgb(15 23 42 / 0.76);
  backdrop-filter: blur(6px);
  color: #f8fafc;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  box-shadow: var(--shadow-sm);
}

.dims-sep {
  color: rgb(148 163 184 / 0.8);
}

.axis-x {
  color: #f87171;
}

.axis-y {
  color: #4ade80;
}

.axis-z {
  color: #60a5fa;
}

.empty-stage-badge {
  position: absolute;
  top: var(--space-3);
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 0.42rem 0.85rem;
  border-radius: var(--radius-full);
  background-color: rgb(255 255 255 / 0.88);
  border: 1px solid rgb(15 23 42 / 0.1);
  backdrop-filter: blur(8px);
  color: var(--color-text-secondary);
  font-size: 0.8125rem;
  font-weight: 500;
  white-space: nowrap;
  max-width: calc(100% - 2rem);
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  box-shadow: var(--shadow-sm);
}

.viewer-drop-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: grid;
  place-items: center;
  background-color: rgb(15 23 42 / 0.55);
  backdrop-filter: blur(4px);
  pointer-events: none;
}

.viewer-drop-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-6) var(--space-8);
  border-radius: var(--radius-lg);
  background-color: var(--color-surface);
  border: 2px dashed var(--color-primary);
  color: var(--color-primary-hover);
  box-shadow: var(--shadow-lg);
  text-align: center;
}

.viewer-drop-card span {
  font-size: 0.8125rem;
  color: var(--color-text-secondary);
}

/* Bottom Toolbar */
.viewer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  background-color: var(--color-surface-subtle);
  border-top: 1px solid var(--color-border);
}

.toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.toolbar-label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
}

.segmented-control {
  display: inline-flex;
  padding: 2px;
  border-radius: var(--radius-sm);
  background-color: var(--color-border);
}

.seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.6rem;
  border: none;
  border-radius: 4px;
  background-color: transparent;
  color: var(--color-text-secondary);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast);
}

.seg-btn:hover {
  color: var(--color-text-primary);
}

.seg-btn.is-active {
  background-color: var(--color-surface);
  color: var(--color-text-primary);
  box-shadow: var(--shadow-sm);
}

.toggle-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.32rem 0.65rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-surface);
  color: var(--color-text-secondary);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    border-color var(--transition-fast),
    color var(--transition-fast);
}

.toggle-chip:hover:not(:disabled) {
  color: var(--color-text-primary);
  border-color: var(--color-text-muted);
}

.toggle-chip.is-active {
  background-color: var(--color-primary-soft);
  border-color: var(--color-primary-border);
  color: var(--color-primary-hover);
}

.toggle-chip:disabled,
.tool-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.rotate-controls {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  height: 30px;
  padding: 0 0.55rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-surface);
  color: var(--color-text-primary);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    border-color var(--transition-fast),
    color var(--transition-fast);
}

.tool-btn:hover:not(:disabled) {
  background-color: var(--color-surface-subtle);
  border-color: var(--color-text-muted);
}

.tool-btn-icon {
  width: 30px;
  padding: 0;
}

.axis-btn {
  font-family: var(--font-mono);
}

.axis-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.axis-dot-x {
  background-color: #ef4444;
}

.axis-dot-y {
  background-color: #22c55e;
}

.axis-dot-z {
  background-color: #3b82f6;
}

@media (max-width: 640px) {
  .viewer-stage {
    height: 360px;
  }

  .hud-bottom-right {
    display: none;
  }

  .empty-stage-badge {
    font-size: 0.75rem;
    padding: 0.35rem 0.65rem;
  }
}
</style>
