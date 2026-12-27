interface Point2D {
  x: number
  z: number
}

interface Vec3 {
  x: number
  y: number
  z: number
}

interface Triangle {
  a: Vec3
  b: Vec3
  c: Vec3
}

function buildBinaryStl(triangles: Triangle[], headerText: string): ArrayBuffer {
  const headerBytes = 80
  const triangleByteLength = 50
  const buffer = new ArrayBuffer(headerBytes + 4 + triangles.length * triangleByteLength)
  const view = new DataView(buffer)

  const encodedHeader = new TextEncoder().encode(headerText.slice(0, headerBytes))
  new Uint8Array(buffer, 0, encodedHeader.length).set(encodedHeader)

  view.setUint32(headerBytes, triangles.length, true)

  let offset = headerBytes + 4
  for (const { a, b, c } of triangles) {
    const ux = b.x - a.x
    const uy = b.y - a.y
    const uz = b.z - a.z
    const vx = c.x - a.x
    const vy = c.y - a.y
    const vz = c.z - a.z

    let nx = uy * vz - uz * vy
    let ny = uz * vx - ux * vz
    let nz = ux * vy - uy * vx
    const length = Math.hypot(nx, ny, nz) || 1
    nx /= length
    ny /= length
    nz /= length

    view.setFloat32(offset, nx, true)
    view.setFloat32(offset + 4, ny, true)
    view.setFloat32(offset + 8, nz, true)

    view.setFloat32(offset + 12, a.x, true)
    view.setFloat32(offset + 16, a.y, true)
    view.setFloat32(offset + 20, a.z, true)

    view.setFloat32(offset + 24, b.x, true)
    view.setFloat32(offset + 28, b.y, true)
    view.setFloat32(offset + 32, b.z, true)

    view.setFloat32(offset + 36, c.x, true)
    view.setFloat32(offset + 40, c.y, true)
    view.setFloat32(offset + 44, c.z, true)

    view.setUint16(offset + 48, 0, true)
    offset += triangleByteLength
  }

  return buffer
}

/**
 * Generates a watertight mechanical L-bracket with a 45° reinforcing gusset
 * (68 × 46 × 56 mm, Z-up) as a real binary STL File for interactive preview demos.
 */
export function createSampleBracketStlFile(): File {
  const depthY = 46
  const yFront = -depthY / 2
  const yBack = depthY / 2

  // 7-vertex star-shaped profile from v0 = (0, 0), strictly CCW in (X, Z)
  const profile: Point2D[] = [
    { x: 0, z: 0 },
    { x: 68, z: 0 },
    { x: 68, z: 12 },
    { x: 26, z: 12 },
    { x: 14, z: 24 },
    { x: 14, z: 56 },
    { x: 0, z: 56 },
  ]

  const triangles: Triangle[] = []
  const origin = profile[0]!

  // Front cap (y = yFront, normal -Y) & Back cap (y = yBack, normal +Y)
  for (let i = 1; i < profile.length - 1; i++) {
    const p1 = profile[i]!
    const p2 = profile[i + 1]!

    triangles.push({
      a: { x: origin.x, y: yFront, z: origin.z },
      b: { x: p1.x, y: yFront, z: p1.z },
      c: { x: p2.x, y: yFront, z: p2.z },
    })

    triangles.push({
      a: { x: origin.x, y: yBack, z: origin.z },
      b: { x: p2.x, y: yBack, z: p2.z },
      c: { x: p1.x, y: yBack, z: p1.z },
    })
  }

  // Side walls connecting front and back profiles
  for (let i = 0; i < profile.length; i++) {
    const curr = profile[i]!
    const next = profile[(i + 1) % profile.length]!

    const a1: Vec3 = { x: curr.x, y: yFront, z: curr.z }
    const b1: Vec3 = { x: next.x, y: yFront, z: next.z }
    const b2: Vec3 = { x: next.x, y: yBack, z: next.z }
    const a2: Vec3 = { x: curr.x, y: yBack, z: curr.z }

    triangles.push({ a: a1, b: a2, c: b2 })
    triangles.push({ a: a1, b: b2, c: b1 })
  }

  const stlBuffer = buildBinaryStl(triangles, 'PrintOrderApp Demo L-Bracket 68x46x56mm')
  return new File([stlBuffer], 'uchwyt-katowy-demo.stl', {
    type: 'model/stl',
  })
}
