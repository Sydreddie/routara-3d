/**
 * ROUTARA 3D — Photorealistic Warehouse Scene
 *
 * Renders the warehouse grid and live robot telemetry. The delivery form
 * supplies selectable pickup and destination markers.
 */

import * as THREE from "three"
import {
  Component, createContext, useContext, memo, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { Html, Line, OrbitControls } from "@react-three/drei"
import { useSimStore } from "@/store/simulation"
import type { Robot } from "@/types"
import { listLocations } from "@/services/api"
import { CHARGING_STATIONS, DISTRICTS, LAYOUT_ZONES, RACK_BLOCKS, SUPPORT_COLUMNS, directionAngle, type Fixture } from "@/warehouse/layout2d"
import type { WarehouseDestination } from "@/warehouse/Warehouse2D"
import { frameDistance } from "./framing"
import { CAMERA_EVENT } from "@/warehouse/camera"
import { FLEET_IDS, robotColor, robotStatusColor } from "@/lib/robotVisuals"

// ---------- Grid / world conversion (must match backend app/simulation/grid.py) ----------
export const GRID_ROWS = 30
export const GRID_COLS = 45
export const CELL = 2.0
export const WAREHOUSE_SIZE = GRID_COLS * CELL
const WAREHOUSE_DEPTH = GRID_ROWS * CELL
const ORIGIN_X = -(GRID_COLS * CELL) / 2.0 // -30
const ORIGIN_Z = -(GRID_ROWS * CELL) / 2.0 // -30

export function worldToGrid(x: number, z: number): { row: number; col: number } {
  const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor((z - ORIGIN_Z) / CELL)))
  const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor((x - ORIGIN_X) / CELL)))
  return { row, col }
}

export function gridToWorld(row: number, col: number): { x: number; z: number } {
  return { x: ORIGIN_X + col * CELL + CELL / 2, z: ORIGIN_Z + row * CELL + CELL / 2 }
}

// Rack blocks from the backend layout: cols [2..6] [9..13] [16..20] [23..27],
// front half rows 4..12, back half rows 16..24 (rows 13..15 are a cross-aisle).
const AISLE_CENTERS_X = [7.5, 14.5, 21.5, 28.5, 35.5].map((c) => ORIGIN_X + c * CELL)
const CROSS_AISLE_Z = ORIGIN_Z + 14.5 * CELL

// ---------- Procedural textures (no network assets) ----------
function makeConcreteTexture(): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = 512
  c.height = 512
  const ctx = c.getContext("2d")!
  ctx.fillStyle = "#3c4249"
  ctx.fillRect(0, 0, 512, 512)

  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.045})`
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.09})`
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
  }
  // Oil / water stains
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * 512
    const y = Math.random() * 512
    const r = 25 + Math.random() * 110
    const g = ctx.createRadialGradient(x, y, 2, x, y, r)
    g.addColorStop(0, `rgba(10,12,14,${0.18 + Math.random() * 0.2})`)
    g.addColorStop(1, "rgba(10,12,14,0)")
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // Expansion joints
  ctx.strokeStyle = "rgba(8,10,12,0.65)"
  ctx.lineWidth = 4
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, 512)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i)
    ctx.lineTo(512, i)
    ctx.stroke()
  }
  return c
}

function makeCardboardTexture(): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = 256
  c.height = 256
  const ctx = c.getContext("2d")!
  ctx.fillStyle = "#b5854f"
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(90,58,32,${Math.random() * 0.14})`
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6)
  }
  // Packing tape
  ctx.fillStyle = "rgba(226,214,190,0.5)"
  ctx.fillRect(0, 118, 256, 20)
  ctx.fillStyle = "rgba(120,80,45,0.35)"
  ctx.fillRect(120, 0, 16, 256)
  return c
}

function makeWoodTexture(): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = 256
  c.height = 256
  const ctx = c.getContext("2d")!
  ctx.fillStyle = "#6b4a30"
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 220; i++) {
    ctx.strokeStyle = `rgba(${40 + Math.random() * 40},${26 + Math.random() * 25},${14 + Math.random() * 16},0.55)`
    ctx.lineWidth = 1 + Math.random() * 2
    ctx.beginPath()
    const y = Math.random() * 256
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(90, y + 6, 170, y - 6, 256, y + 2)
    ctx.stroke()
  }
  return c
}

// Cache only CPU-side images. Shared Three materials retain renderer dispose
// listeners across route changes, so each canvas owns its GPU resources.
const concreteImage = makeConcreteTexture()
const cardboardImage = makeCardboardTexture()
const woodImage = makeWoodTexture()

function createMaterials() {
  const texConcrete = new THREE.CanvasTexture(concreteImage)
  texConcrete.wrapS = texConcrete.wrapT = THREE.RepeatWrapping
  texConcrete.repeat.set(10, 10)
  texConcrete.colorSpace = THREE.SRGBColorSpace

  const texCardboard = new THREE.CanvasTexture(cardboardImage)
  texCardboard.wrapS = texCardboard.wrapT = THREE.RepeatWrapping
  texCardboard.colorSpace = THREE.SRGBColorSpace

  const texWood = new THREE.CanvasTexture(woodImage)
  texWood.wrapS = texWood.wrapT = THREE.RepeatWrapping
  texWood.colorSpace = THREE.SRGBColorSpace

  // ---------- Shared materials ----------
  const matFloor = new THREE.MeshStandardMaterial({
    map: texConcrete,
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.12,
  })
  const matSteel = new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.38, metalness: 0.92 })
  const matSteelDark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.45, metalness: 0.9 })
  const matCardboard = new THREE.MeshStandardMaterial({ map: texCardboard, roughness: 0.88, metalness: 0.02 })
  const matWood = new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.9, metalness: 0.03 })
  const matWall = new THREE.MeshStandardMaterial({ color: 0x191c20, roughness: 0.95, metalness: 0.05 })
  const matHeadlight = new THREE.MeshStandardMaterial({
    color: 0xfff6e0,
    emissive: 0xfff2d0,
    emissiveIntensity: 3.2,
  })
  return { matFloor, matSteel, matSteelDark, matCardboard, matWood, matWall, matHeadlight }
}

const Materials = createContext<ReturnType<typeof createMaterials> | null>(null)
function SceneMaterials({ children }: { children: ReactNode }) {
  const materials = useMemo(createMaterials, [])
  useEffect(() => () => {
    for (const material of Object.values(materials)) {
      material.map?.dispose()
      material.dispose()
    }
  }, [materials])
  return <Materials.Provider value={materials}>{children}</Materials.Provider>
}

// ---------- Small helpers ----------
function ZoneMark({
  x,
  z,
  width,
  depth,
  color,
  opacity = 0.18,
}: {
  x: number
  z: number
  width: number
  depth: number
  color: string
  opacity?: number
}) {
  return (
    <group position={[x, 0, z]}>
      {/* Decorative only — never swallow a destination click meant for the floor. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} raycast={() => null}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Line
        raycast={() => null}
        points={[
          [-width / 2, 0.02, -depth / 2],
          [width / 2, 0.02, -depth / 2],
          [width / 2, 0.02, depth / 2],
          [-width / 2, 0.02, depth / 2],
          [-width / 2, 0.02, -depth / 2],
        ]}
        color={color}
        lineWidth={1.4}
        transparent
        opacity={0.55}
      />
    </group>
  )
}

function GlowStrip({ x, z, width, depth }: { x: number; z: number; width: number; depth: number }) {
  return (
    <group position={[x, 0.02, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color="#00d4ff" transparent opacity={0.75} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <planeGeometry args={[width * 3.2, depth * 3.2]} />
        <meshBasicMaterial color="#00d4ff" transparent opacity={0.07} depthWrite={false} />
      </mesh>
    </group>
  )
}

// ---------- Static environment ----------
function Floor() {
  const { matFloor } = useContext(Materials)!
  return (
    <mesh
      name="floor"
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      receiveShadow
    >
      <planeGeometry args={[WAREHOUSE_SIZE, WAREHOUSE_DEPTH]} />
      <primitive object={matFloor} attach="material" />
    </mesh>
  )
}

function Walls() {
  const { matWall } = useContext(Materials)!
  const h = 10
  const t = 0.6
  const half = WAREHOUSE_SIZE / 2
  const halfDepth = WAREHOUSE_DEPTH / 2
  return (
    <group>
      {/* Cutaway shell: three full walls + a low front parapet so the operator
          can always see the pickup row / robots parked at the near edge. */}
      {[
        { pos: [0, h / 2, -halfDepth] as const, size: [WAREHOUSE_SIZE + t, h, t] as const },
        { pos: [-half, h / 2, 0] as const, size: [t, h, WAREHOUSE_DEPTH] as const },
        { pos: [half, h / 2, 0] as const, size: [t, h, WAREHOUSE_DEPTH] as const },
      ].map((w, i) => (
        <mesh key={`wall-${i}`} position={w.pos as unknown as [number, number, number]} castShadow receiveShadow>
          <boxGeometry args={w.size as unknown as [number, number, number]} />
          <primitive object={matWall} attach="material" />
        </mesh>
      ))}

      {/* Low front curb (cutaway edge) */}
      <mesh position={[0, 0.55, halfDepth]} castShadow receiveShadow>
        <boxGeometry args={[WAREHOUSE_SIZE + t, 1.1, t]} />
        <primitive object={matWall} attach="material" />
      </mesh>

      {/* Front corner columns to keep the industrial silhouette */}
      {[-half + 0.6, half - 0.6].map((x, i) => (
        <mesh key={`col-${i}`} position={[x, h / 2, halfDepth]} castShadow>
          <boxGeometry args={[1.2, h, 1.2]} />
          <primitive object={matWall} attach="material" />
        </mesh>
      ))}

      {/* Skirting line, reads as a real warehouse wall base */}
      {[
        { pos: [0, 0.35, -halfDepth + 0.35] as const, size: [WAREHOUSE_SIZE, 0.7, 0.12] as const },
        { pos: [-half + 0.35, 0.35, 0] as const, size: [0.12, 0.7, WAREHOUSE_DEPTH] as const },
        { pos: [half - 0.35, 0.35, 0] as const, size: [0.12, 0.7, WAREHOUSE_DEPTH] as const },
      ].map((w, i) => (
        <mesh key={`skirt-${i}`} position={w.pos as unknown as [number, number, number]}>
          <boxGeometry args={w.size as unknown as [number, number, number]} />
          <meshStandardMaterial color={0x0d0f11} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

function RackUnit({ x, z, width, depth, height, levels = 3 }: { x: number; z: number; width: number; depth: number; height: number; levels?: number }) {
  const { matSteel, matSteelDark, matCardboard } = useContext(Materials)!
  const levelH = height / (levels + 0.55)
  const bays = Math.max(1, Math.round(width / 1.85))
  const rows = Math.max(1, Math.round(depth / 1.85))
  const cartonW = width / bays - 0.25
  const cartonD = depth / rows - 0.25
  const cartonH = Math.min(0.95, levelH - 0.55)

  // Every carton on every shelf, placed with a single instanced draw call.
  const cartons = useMemo(() => {
    const out: Array<{ pos: [number, number, number]; shade: number }> = []
    for (let lvl = 0; lvl < levels; lvl++) {
      const shelfY = levelH * (lvl + 1) + 0.06
      for (let bay = 0; bay < bays; bay++) {
        for (let row = 0; row < rows; row++) {
          if ((row * 7 + bay * 3 + lvl + depth) % 9 < 2) continue
          const px = -width / 2 + (bay + 0.5) * (width / bays)
          const pz = -depth / 2 + (row + 0.5) * (depth / rows)
          out.push({
            pos: [px, shelfY + cartonH / 2, pz],
            shade: (bay + row + lvl) % 3,
          })
        }
      }
    }
    return out
  }, [width, depth, levelH, cartonH, levels, rows, bays])

  const instRef = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = instRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const tints = [new THREE.Color("#c3925a"), new THREE.Color("#b5854f"), new THREE.Color("#a97b47")]
    cartons.forEach((c, i) => {
      dummy.position.set(c.pos[0], c.pos[1], c.pos[2])
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, tints[c.shade])
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [cartons])

  return (
    <group position={[x, 0, z]}>
      {/* Uprights */}
      {[
        [-width / 2 + 0.18, -depth / 2 + 0.18],
        [width / 2 - 0.18, -depth / 2 + 0.18],
        [-width / 2 + 0.18, depth / 2 - 0.18],
        [width / 2 - 0.18, depth / 2 - 0.18],
        [0, -depth / 2 + 0.18],
        [0, depth / 2 - 0.18],
      ].map(([cx, cz], i) => (
        <mesh key={`u-${i}`} position={[cx, height / 2, cz]} castShadow receiveShadow>
          <boxGeometry args={[0.24, height, 0.24]} />
          <primitive object={matSteel} attach="material" />
        </mesh>
      ))}

      {/* Shelves */}
      {Array.from({ length: levels }).map((_, lvl) => {
        const y = levelH * (lvl + 1)
        return (
          <mesh key={`shelf-${lvl}`} position={[0, y, 0]} castShadow receiveShadow>
            <boxGeometry args={[width, 0.12, depth]} />
            <meshStandardMaterial color="#ad5723" roughness={0.62} metalness={0.35} />
          </mesh>
        )
      })}
      {/* Top rail */}
      <mesh position={[0, height, 0]} castShadow>
        <boxGeometry args={[width, 0.16, 0.16]} />
        <primitive object={matSteel} attach="material" />
      </mesh>

      <instancedMesh ref={instRef} args={[undefined, undefined, cartons.length]} castShadow receiveShadow>
        <boxGeometry args={[cartonW, cartonH, cartonD]} />
        <primitive object={matCardboard} attach="material" />
      </instancedMesh>
    </group>
  )
}

function RackBlocks() {
  const racks = useSimStore(s => s.sim?.facility?.racks) ?? RACK_BLOCKS
  return (
    <group>
      {racks.map(({ id, rect, levels }) => {
        const { rowMin, rowMax, colMin, colMax } = rect
        const { x, z } = gridToWorld((rowMin + rowMax) / 2, (colMin + colMax) / 2)
        return (
          <group key={id}>
            <RackUnit x={x} z={z} levels={levels} width={(colMax - colMin + 1) * CELL - 1} depth={(rowMax - rowMin + 1) * CELL - 1} height={(levels ?? 3)*1.4} />
            <LabelSprite text={id} color="#f5f3ea" position={[x, (levels ?? 3)*1.4+0.45, z]} height={1.25} />
          </group>
        )
      })}
    </group>
  )
}

function CeilingAndLights() {
  const lights: Array<[number, number]> = [
    [-18, -16],
    [6, -16],
    [-18, 10],
    [6, 10],
    [18, -2],
    [-18, 25],
    [10, 25],
  ]
  return (
    <group>
      {/* Open roof keeps the operations view unobstructed. */}
      {/* High-bay fixtures + their light */}
      {lights.map(([x, z], i) => (
        <group key={`lamp-${i}`} position={[x, 9.4, z]}>
          <spotLight
            position={[0, -0.4, 0]}
            angle={0.85}
            penumbra={0.7}
            intensity={120}
            distance={48}
            decay={1.7}
            color={0xfff2df}
            castShadow={false}
          />
        </group>
      ))}
    </group>
  )
}

function AisleGuides() {
  const facility = useSimStore(s => s.sim?.facility)
  return (
    <group>
      {(facility ? [9, 16, 28, 35].map(col => gridToWorld(0,col).x) : AISLE_CENTERS_X).map((x, i) => (
        <GlowStrip key={`aisle-${i}`} x={x} z={0} width={0.16} depth={WAREHOUSE_DEPTH - 6} />
      ))}
      <GlowStrip x={0} z={CROSS_AISLE_Z} width={WAREHOUSE_SIZE - 6} depth={0.16} />
      {/* Painted walkway edges */}
      {[-1, 1].map((side, i) => (
        <GlowStrip key={`cross-edge-${i}`} x={0} z={CROSS_AISLE_Z + side * 3.2} width={WAREHOUSE_SIZE - 8} depth={0.07} />
      ))}
    </group>
  )
}

type Zone = { zone_id: string; label: string; x: number; z: number; row: number; col: number }

function Zones({ zones }: { zones: Zone[] }) {
  return (
    <group>
      {zones.map((z) => {
        const isDelivery = z.zone_id.startsWith("DELIVERY")
        const isPickup = z.zone_id.startsWith("PICKUP-")
        const color = isDelivery ? "#00d4ff" : isPickup ? "#fbbf24" : z.zone_id.includes("CHARGING") ? "#a855f7" : z.zone_id.includes("RESTRICTED") ? "#ef4444" : z.zone_id.includes("BUFFER") ? "#f59e0b" : "#10b981"
        const x = z.x
        const zz = z.z
        return (
            <group key={z.zone_id}>
            <ZoneMark x={x} z={zz} width={6} depth={4} color={color} opacity={isDelivery ? 0.2 : 0.14} />
            {(isDelivery || isPickup || z.zone_id.includes("BUFFER")) && <LabelSprite text={z.label} color={isDelivery ? "#00d4ff" : "#fbbf24"} position={[x, 0.75, zz]} height={0.62} />}
          </group>
        )
      })}
    </group>
  )
}

// ---------- Text sprite labels (fully offline, no font download) ----------
function makeLabelTexture(text: string, color: string) {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")!
  const font = "600 44px 'IBM Plex Sans Variable', 'Segoe UI', system-ui, sans-serif"
  ctx.font = font
  const textWidth = ctx.measureText(text).width
  const w = Math.ceil(textWidth) + 40
  const h = 80
  canvas.width = w
  canvas.height = h
  const c2 = canvas.getContext("2d")!
  c2.font = font
  c2.textAlign = "center"
  c2.textBaseline = "middle"

  const r = 14
  c2.beginPath()
  c2.moveTo(4 + r, 4)
  c2.lineTo(w - 4 - r, 4)
  c2.quadraticCurveTo(w - 4, 4, w - 4, 4 + r)
  c2.lineTo(w - 4, h - 4 - r)
  c2.quadraticCurveTo(w - 4, h - 4, w - 4 - r, h - 4)
  c2.lineTo(4 + r, h - 4)
  c2.quadraticCurveTo(4, h - 4, 4, h - 4 - r)
  c2.lineTo(4, 4 + r)
  c2.quadraticCurveTo(4, 4, 4 + r, 4)
  c2.closePath()
  c2.fillStyle = "rgba(6, 10, 14, 0.78)"
  c2.fill()
  c2.lineWidth = 3
  c2.strokeStyle = color
  c2.stroke()

  c2.fillStyle = color
  c2.fillText(text, w / 2, h / 2 + 2)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return { tex, aspect: w / h }
}

function LabelSprite({ text, color, position, height = 0.62, pixels, raised }: { text: string; color: string; position: [number, number, number]; height?: number; pixels?: number; raised?: boolean }) {
  const screenHeight = useThree(s => s.size.height)
  const scale = pixels ? pixels * 2 * Math.tan(29 * Math.PI / 180) / Math.max(screenHeight, 1) : height
  const { tex, aspect } = useMemo(() => makeLabelTexture(text, color), [text, color])
  // Three's default sprite geometry is global. Give the label its own
  // buffers so a retired renderer cannot stay attached to that singleton.
  const geometry = useMemo(() => new THREE.Sprite().geometry.clone(), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <sprite geometry={geometry} center-y={pixels ? (raised ? -1.35 : -0.22) : 0.5} position={position} scale={[scale * aspect, scale, 1]} renderOrder={pixels ? 24 : 20} raycast={() => null}>
      <spriteMaterial map={tex} sizeAttenuation={!pixels} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </sprite>
  )
}

// ---------- Robots ----------
function RobotModel({
  robot,
  raisedLabel,
  selected,
  showLabels,
  onSelect,
}: {
  robot: Robot
  raisedLabel: boolean
  selected: boolean
  showLabels: boolean
  onSelect: (id: string) => void
}) {
  const { matSteel, matSteelDark, matHeadlight, matCardboard, matWood } = useContext(Materials)!
  const group = useRef<THREE.Group>(null)
  const target = useRef(new THREE.Vector3(robot.x, 0, robot.z))
  // Only the first spawn position is passed to the scene graph. Subsequent
  // positions are interpolated inside useFrame, so React never re-applies a
  // position prop on every telemetry tick (which caused visible stutter and
  // needless reconciler work).
  const spawn = useRef<[number, number, number]>([robot.x, 0, robot.z])
  const ledMat = useRef<THREE.MeshStandardMaterial>(null)
  const ringRef = useRef<THREE.Mesh>(null)

  useEffect(() => {
    target.current.set(robot.x, 0, robot.z)
  }, [robot.x, robot.z])

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const dx = target.current.x - g.position.x
    const dz = target.current.z - g.position.z
    const distance = Math.hypot(dx, dz)

    // A dropped update or an aisle turn must never draw a diagonal shortcut
    // through a rack. Smooth only within one straight cell segment.
    if (distance > CELL + 0.01 || (Math.abs(dx) > 0.01 && Math.abs(dz) > 0.01)) {
      g.position.set(target.current.x, 0, target.current.z)
    } else if (distance > 0.001) {
      const k = 1 - Math.exp(-16 * delta)
      g.position.x += dx * k
      g.position.z += dz * k
    }

    if (ledMat.current) ledMat.current.emissiveIntensity = failed ? 3 : 1.4
  })

  const accent = new THREE.Color(robotColor(robot))
  const status = new THREE.Color(robotStatusColor(robot.state))
  const failed = robot.state === "FAILED" || robot.state === "OFFLINE" || robot.state === "COLLIDED"

  return (
    <group ref={group} position={spawn.current}>
      {/* Invisible hit area tracks the rendered (interpolated) robot, so any AMR
          can be selected reliably even while the fleet is moving. */}
      <mesh
        position={[0, 0.95, 0]}
        onClick={(e) => {
          e.stopPropagation()
          if (e.delta < 5) onSelect(robot.robot_id)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => (document.body.style.cursor = "auto")}
      >
        <boxGeometry args={[2.3, 2.0, 1.7]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[1.15, 1.42, 48]} />
          <meshBasicMaterial color={accent} transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}

      <group rotation={[0,Math.PI - directionAngle(robot.direction)*Math.PI/180,0]} scale={[.86,1,.86]}>
      {/* Chassis */}
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.42, 1.25]} />
        <meshStandardMaterial color={failed ? 0x2a2a2a : 0x23262a} roughness={0.42} metalness={0.75} />
      </mesh>
      {/* Accent body shell */}
      <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.62, 0.24, 1.02]} />
        <meshStandardMaterial color={accent} roughness={0.32} metalness={0.65} emissive={accent} emissiveIntensity={0.12} />
      </mesh>

      {/* Wheels */}
      {[
        [-0.78, -0.5],
        [0.78, -0.5],
        [-0.78, 0.5],
        [0.78, 0.5],
      ].map(([x, z], i) => (
        <mesh key={`wheel-${i}`} position={[x, 0.28, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.3, 0.3, 0.22, 20]} />
          <meshStandardMaterial color={0x0b0c0e} roughness={0.85} metalness={0.1} />
        </mesh>
      ))}

      {/* Mast + sensor puck */}
      <mesh position={[0, 0.95, -0.08]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, 0.4, 12]} />
        <primitive object={matSteel} attach="material" />
      </mesh>
      <mesh position={[0, 1.18, -0.08]} castShadow>
        <cylinderGeometry args={[0.26, 0.3, 0.14, 24]} />
        <primitive object={matSteelDark} attach="material" />
      </mesh>
      <mesh ref={ringRef} position={[0, 1.26, -0.08]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.12, 0.3, 32]} />
        <meshBasicMaterial color={status} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Status LED bar (status colour, separate from identity colour) */}
      <mesh position={[0, 0.7, 0.53]}>
        <boxGeometry args={[0.6, 0.09, 0.05]} />
        <meshStandardMaterial ref={ledMat} color={status} emissive={status} emissiveIntensity={2.2} toneMapped={false} />
      </mesh>

      {/* Headlights */}
      {[-0.62, 0.62].map((x, i) => (
        <mesh key={`hl-${i}`} position={[x, 0.5, 0.63]}>
          <boxGeometry args={[0.24, 0.13, 0.06]} />
          <primitive object={matHeadlight} attach="material" />
        </mesh>
      ))}

      {/* Cargo */}
      {robot.cargo_id && (
        <group position={[0, 0.84, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.15, 0.62, 0.8]} />
            <primitive object={matCardboard} attach="material" />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <boxGeometry args={[1.21, 0.04, 0.86]} />
            <primitive object={matWood} attach="material" />
          </mesh>
        </group>
      )}

      <mesh position={[0,1.31,0.53]} rotation={[Math.PI/2,0,0]}>
        <coneGeometry args={[0.24,0.46,3]} />
        <meshBasicMaterial color="#fff7dc" />
      </mesh>
      </group>
      {(showLabels || failed || selected) && (
        <LabelSprite
          text={failed || selected ? `${robot.robot_id} · ${robot.state} · ${Math.round(robot.battery)}%` : robot.robot_id}
          color={failed ? "#ff9b91" : "#fff8ea"}
          position={[0, 3.6, 0]}
          pixels={selected || failed ? 23 : 19}
          raised={raisedLabel}
        />
      )}
    </group>
  )
}

function RobotPath({ robot, showPaths }: { robot: Robot; showPaths: boolean }) {
  // The backend sends a fresh `route` array on every snapshot even when the
  // path is unchanged. Key the geometry on the actual cells so a Line is not
  // rebuilt (and old buffers garbage-collected) on every 10 Hz update.
  const routeKey = useMemo(
    () => (robot.route || []).map((wp) => `${wp.row}:${wp.col}`).join("|"),
    [robot.route]
  )
  const points = useMemo(() => {
    if (!robot.route || robot.route.length < 2) return null
    const pts = robot.route.map((wp) => [wp.x, 0.045, wp.z] as [number, number, number])
    return pts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey])

  if (!points) return null
  const color = robot.state === "FAILED" || robot.state === "OFFLINE" || robot.state === "COLLIDED" ? "#ef4444" : robotColor(robot)

  return (
    <Line
      points={points}
      color={color}
      lineWidth={showPaths ? 2.2 : 0.9}
      transparent
      opacity={showPaths ? 0.55 : 0.12}
      dashed
      dashSize={0.55}
      gapSize={0.35}
    />
  )
}

// ---------- Destination marker ----------
interface Dest {
  x: number
  z: number
  valid: boolean
  row: number
  col: number
  reason?: string
}

function DestinationMarker({ dest }: { dest: Dest }) {
  const color = dest.valid ? "#10b981" : "#ef4444"
  return (
    <group position={[dest.x, 0.03, dest.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.62, 0.95, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.055, 0.16, 1.6, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <coneGeometry args={[0.22, 0.5, 20]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} />
      </mesh>
      <Html center distanceFactor={26} position={[0, 1.75, 0]} style={{ pointerEvents: "none" }}>
        <div
          className={`whitespace-nowrap rounded px-2 py-1 text-[10px] font-semibold shadow-lg ${
            dest.valid ? "bg-emerald-500 text-black" : "bg-rose-600 text-white"
          }`}
        >
          {dest.valid ? `DELIVER TO R${dest.row} C${dest.col}` : dest.reason || "Invalid destination"}
        </div>
      </Html>
    </group>
  )
}

function Equipment({ fixture: f }: { fixture: Fixture }) {
  const { matWood, matCardboard, matSteelDark } = useContext(Materials)!
  const { x, z } = gridToWorld((f.rowMin+f.rowMax)/2, (f.colMin+f.colMax)/2)
  const width = (f.colMax-f.colMin+1)*CELL-0.48
  const depth = (f.rowMax-f.rowMin+1)*CELL-0.48
  if (f.kind === "column") return <mesh position={[x,2,z]} material={matSteelDark}><boxGeometry args={[0.7,4,0.7]}/></mesh>
  if (f.kind === "pallet") return <group position={[x,0,z]}>
    {Array.from({ length:f.rowMax-f.rowMin+1 }, (_,r) =>
      Array.from({length:f.colMax-f.colMin+1}, (_,c) => {
        const h = 0.85 + ((r+2*c)%3)*0.5
        return <group key={r+"-"+c} position={[(c-(f.colMax-f.colMin)/2)*CELL,0,(r-(f.rowMax-f.rowMin)/2)*CELL]}>
          <mesh material={matWood} position={[0,0.11,0]}><boxGeometry args={[1.72,0.22,1.55]}/></mesh>
          <mesh material={matCardboard} position={[0,h/2+0.22,0]} castShadow><boxGeometry args={[1.55,h,1.4]}/></mesh>
          <mesh position={[0,h+0.23,0]}><boxGeometry args={[0.13,0.03,1.42]}/><meshStandardMaterial color="#e8d0a2"/></mesh>
        </group>
      }))}
  </group>
  if (f.kind === "charge") return <group position={[x,0,z]}>
    {[-1,1].map(dx=><group key={dx} position={[dx,0,0]}>
      <mesh material={matSteelDark} position={[0,1,0]}><boxGeometry args={[1.35,2,1]}/></mesh>
      <mesh position={[0,1.6,0.52]}><boxGeometry args={[1,0.23,0.06]}/><meshBasicMaterial color="#80e5d3"/></mesh>
    </group>)}
  </group>
  const conveyor = f.kind === "roller"
  return <group position={[x,0,z]}>
    <mesh material={matSteelDark} position={[0,0.65,0]} castShadow><boxGeometry args={[width,1.3,depth]}/></mesh>
    {conveyor ? Array.from({length:24},(_,i)=>
      <mesh key={i} position={[width*((i+.5)/24-.5),1.39,0]} rotation={[Math.PI/2,0,0]}>
        <cylinderGeometry args={[.19,.19,depth-.15,8]}/><meshStandardMaterial color="#abb4ba" metalness={.48}/>
      </mesh>) : <>
      <mesh position={[0,1.36,0]}><boxGeometry args={[width,.15,depth]}/><meshStandardMaterial color="#adb4b1"/></mesh>
      <mesh position={[-1.6,1.98,-.55]} material={matSteelDark}><boxGeometry args={[1.4,1.1,.27]}/></mesh>
      {[-.35,1.47].map(dx=><mesh key={dx} position={[dx,1.83,.32]} castShadow>
        <boxGeometry args={[1.42,.8,1.36]}/><meshStandardMaterial color={f.kind==="pick"?"#427c87":"#c59664"}/>
      </mesh>)}
    </>}
  </group>
}

function WarehouseDetails() {
  const facility = useSimStore(s => s.sim?.facility)
  const halfDepth = WAREHOUSE_DEPTH / 2
  return (
    <group>
      {/* Loading dock doors set into the back wall */}
      {[-34, -22, -8, 6, 26, 37].map((x, i) => (
        <group key={`dock-${i}`} position={[x, 0, -halfDepth + 0.35]}>
          <mesh position={[0, 2.9, 0]} receiveShadow>
            <boxGeometry args={[9.2, 5.8, 0.2]} />
            <meshStandardMaterial color={0x14171b} roughness={0.85} metalness={0.3} />
          </mesh>
          {Array.from({ length: 9 }).map((_, s) => (
            <mesh key={`slat-${i}-${s}`} position={[0, 0.5 + s * 0.62, 0.12]}>
              <boxGeometry args={[8.9, 0.42, 0.04]} />
              <meshStandardMaterial color={0x1f242a} roughness={0.7} metalness={0.45} />
            </mesh>
          ))}
          <mesh position={[0, 0.04, 0.5]}>
            <boxGeometry args={[9.4, 0.08, 0.8]} />
            <meshStandardMaterial color={0x0b0d10} roughness={0.6} metalness={0.6} />
          </mesh>
          <mesh position={[0, 6.0, 0.2]}>
            <boxGeometry args={[9.2, 0.12, 0.1]} />
            <meshBasicMaterial color="#00d4ff" transparent opacity={0.55} />
          </mesh>
        </group>
      ))}

      {/* Yellow-black safety hatching along the pickup staging edge */}
      {Array.from({ length: 30 }).map((_, i) => (
        <mesh
          key={`hazard-${i}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-28 + i * 2, 0.015, 22.4]}
        >
          <planeGeometry args={[0.95, 0.5]} />
          <meshBasicMaterial color={i % 2 === 0 ? "#f5c542" : "#171a1d"} opacity={0.55} transparent depthWrite={false} />
        </mesh>
      ))}

      {facility?.fixtures.map(f=><Equipment key={f.rowMin+"-"+f.colMin} fixture={f}/>)}
      {facility && DISTRICTS.map(d=>{
        const {x,z}=gridToWorld(d.row,d.col)
        return <LabelSprite key={d.name} text={d.name} position={[x,1.5,z]} color="#ffce85" height={1.85}/>
      })}

      {/* Overhead sprinkler / cable pipes */}
      {[-20, 0, 20].map((z, i) => (
        <mesh key={`pipe-${i}`} position={[0, 8.9, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.16, 0.16, WAREHOUSE_SIZE - 2, 12]} />
          <meshStandardMaterial color={0x384049} roughness={0.5} metalness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

// ---------- Camera controls ----------
// The scene runs in R3F's demand mode. A single scheduler invalidates at ~30 fps
// while the tab is visible. This replaces the old manual `advance()` loop, which
// could conflict with R3F's own invalidation and leave the canvas frozen.
function RenderScheduler({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate)

  useEffect(() => {
    if (!active) return
    let raf = 0
    let last = 0
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      // 30 fps is ample for 10 Hz telemetry and keeps the GPU/CPU free for the
      // rest of the browser (other tabs stay responsive).
      if (t - last < 33) return
      last = t
      invalidate()
    }
    invalidate()
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [active, invalidate])

  return null
}

/** Development-only FPS probe. It never renders in production builds. */
function FpsProbe({ enabled, onSample }: { enabled: boolean; onSample: (fps: number) => void }) {
  const frames = useRef(0)
  const elapsed = useRef(0)
  useFrame((_, delta) => {
    if (!enabled) return
    frames.current += 1
    elapsed.current += delta
    if (elapsed.current >= 0.75) {
      onSample(Math.round(frames.current / elapsed.current))
      frames.current = 0
      elapsed.current = 0
    }
  })
  return null
}

function CameraRig({ robots, selectedRobotId }: { robots: Robot[]; selectedRobotId: string | null }) {
  const { camera, controls, size, gl } = useThree()
  const orbit = controls as unknown as { target: THREE.Vector3; update(): void; maxDistance: number; enableDamping: boolean } | null
  const mode = useRef("reset")
  const transitioning = useRef(false)
  const first = useRef(true)
  const goal = useMemo(() => new THREE.Spherical(), [])
  const current = useMemo(() => new THREE.Spherical(), [])
  const focus = useMemo(() => new THREE.Vector3(), [])
  const offset = useMemo(() => new THREE.Vector3(), [])

  const command = useCallback((action: string) => {
    if (!orbit) return
    if (action === "auto") action = mode.current === "cinematic" ? "free" : "cinematic"
    // Flush residual damping before writing a new preset.
    if (action !== "free") {
      orbit.enableDamping = false
      orbit.update()
      orbit.enableDamping = true
    }
    const preset = ["top","isometric","reset","cinematic"].includes(action)
    const next = preset || action === "follow" ? action : "free"
    mode.current = next
    window.dispatchEvent(new CustomEvent("routara-mode", {detail: next === "reset" ? "free" : next}))
    transitioning.current = action !== "free"
    if (!transitioning.current) return
    goal.setFromVector3(offset.copy(camera.position).sub(orbit.target))
    focus.copy(orbit.target)
    if (preset) {
      focus.set(0,0,0)
      goal.theta = action === "isometric" ? Math.PI/4 : 0
      goal.phi = action === "top" ? 0.0001 : action === "isometric" ? Math.acos(1/Math.sqrt(3)) : 0.54
      goal.radius = frameDistance(WAREHOUSE_SIZE, WAREHOUSE_DEPTH, 6,
        (camera as THREE.PerspectiveCamera).fov, size.width / size.height, goal.phi, goal.theta)
      if (action === "cinematic") goal.radius *= 1.35
      orbit.maxDistance = Math.max(200, goal.radius * 1.7)
    } else if (action === "follow") {
      goal.radius = 24
      goal.phi = 0.77
    } else {
      if (action === "left") goal.theta -= Math.PI/8
      if (action === "right") goal.theta += Math.PI/8
      if (action === "up") goal.phi -= 0.15
      if (action === "down") goal.phi += 0.15
      if (action === "zoomIn") goal.radius *= 0.8
      if (action === "zoomOut") goal.radius *= 1.25
      goal.radius = THREE.MathUtils.clamp(goal.radius, 14, orbit.maxDistance)
      goal.phi = THREE.MathUtils.clamp(goal.phi, 0.0001, 1.13)
    }
  }, [camera, orbit, focus, offset, goal, size.width, size.height])

  useLayoutEffect(() => {
    if (!orbit || !size.width || !size.height) return
    if (mode.current !== "free" && mode.current !== "follow") command(mode.current)
    if (first.current) {
      first.current = false
      camera.position.setFromSpherical(goal)
      orbit.update()
    }
  }, [command, orbit, camera, goal, size.width, size.height])

  useEffect(() => {
    const handle = (e: Event) => command((e as CustomEvent).detail.action)
    const surface = gl.domElement
    const abort = new AbortController()
    const opts = { signal: abort.signal, capture: true }
    let down: PointerEvent | undefined
    const interrupt = () => {
      down = undefined
      if (mode.current !== "free" || transitioning.current) command("free")
    }
    surface.addEventListener("pointerdown", e => { down = e }, opts)
    surface.addEventListener("pointermove", e => {
      if (down && e.buttons && Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY) >= 5) interrupt()
    }, opts)
    for (const event of ["pointercancel","pointerup","lostpointercapture"]) {
      surface.addEventListener(event, () => { down = undefined }, opts)
    }
    surface.addEventListener("wheel",interrupt,{...opts,passive:true})
    window.addEventListener(CAMERA_EVENT, handle, opts)
    return () => abort.abort()
  }, [command,gl])

  useFrame((_, dt) => {
    if (!orbit) return
    const t = orbit.target
    offset.copy(camera.position).sub(t)
    t.set(THREE.MathUtils.clamp(t.x,-45,45),0,THREE.MathUtils.clamp(t.z,-30,30))
    camera.position.copy(t).add(offset)
    if (!transitioning.current) return
    const step = Math.min(dt,0.08)
    const follow = mode.current === "follow"
    if (follow) {
      const robot = robots.find(r => r.robot_id === selectedRobotId)
      if (!robot) return command("free")
      focus.set(robot.x,0,robot.z)
    }
    const alpha = 1 - Math.exp(-step * (follow ? 5 : 8))
    current.setFromVector3(offset)
    if (mode.current === "cinematic") goal.theta += step * 0.14
    const diff = goal.theta - current.theta
    current.theta += Math.atan2(Math.sin(diff), Math.cos(diff)) * alpha
    current.phi += (goal.phi - current.phi) * alpha
    current.radius += (goal.radius - current.radius) * alpha
    t.lerp(focus, alpha)
    camera.position.setFromSpherical(current).add(t)
    orbit.update()
    if (!follow && mode.current !== "cinematic" && t.distanceToSquared(focus)<1e-6 &&
        offset.setFromSpherical(goal).add(focus).distanceToSquared(camera.position)<1e-5) {
      transitioning.current = false
    }
  }, -0.5)
  return null
}

// ---------- Scene ----------
// Static warehouse geometry (floor, walls, racks, props, lighting) never changes
// while robots move. Memoising it keeps each telemetry snapshot from re-reconciling
// thousands of meshes, which was the main source of frame drops during simulation.
const StaticEnvironment = memo(function StaticEnvironment({
  zones,
}: {
  zones: Zone[]
}) {
  const { matSteelDark } = useContext(Materials)!
  const facility = useSimStore(s => s.sim?.facility)
  return (
    <>
      <color attach="background" args={["#070b0e"]} />
      <fog attach="fog" args={["#070b0e", 180, 380]} />

      <ambientLight intensity={1.45} color={0xe2e7eb} />
      <hemisphereLight intensity={0.95} color={0xa8cfe4} groundColor={0x14181c} />
      <directionalLight
        position={[-26, 34, 20]}
        intensity={1.15}
        color={0xcfe4f2}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-near={1}
        shadow-camera-far={110}
        shadow-bias={-0.0006}
      />
      <directionalLight position={[24, 22, -26]} intensity={0.45} color={0x7fb6d8} />

      <Floor />
      {!facility && SUPPORT_COLUMNS.map(({ row, col }) => {
        const { x, z } = gridToWorld(row, col)
        return (
          <mesh key={`${row}-${col}`} position={[x, 2, z]}>
            <boxGeometry args={[0.55, 4, 0.55]} />
            <primitive object={matSteelDark} attach="material" />
          </mesh>
        )
      })}
      {CHARGING_STATIONS.map(({ id, row, col }) => {
        const { x, z } = gridToWorld(row, col)
        return <ZoneMark key={id} x={x} z={z} width={1.7} depth={1.7} color="#a855f7" opacity={0.42} />
      })}
      {LAYOUT_ZONES.filter((zone) => zone.kind === "buffer").map((zone) => {
        const { x, z } = gridToWorld((zone.rowMin + zone.rowMax) / 2, (zone.colMin + zone.colMax) / 2)
        return (
          <group key={zone.id}>
            <ZoneMark x={x} z={z} width={(zone.colMax - zone.colMin + 1) * CELL} depth={(zone.rowMax - zone.rowMin + 1) * CELL} color="#fbbf24" />
            <LabelSprite text={zone.label} color="#fbbf24" position={[x, 1.1, z]} height={1.3} />
          </group>
        )
      })}
      <Walls />
      <Zones zones={zones} />
      <AisleGuides />
      <WarehouseDetails />
      <RackBlocks />
      <CeilingAndLights />
    </>
  )
})

// Keep all marker buttons in the page's React tree. A separate DOM root
// per label retained delegated listeners after the WebGL view closed.
function LocationButtons({ selection }: { selection: LocationSelection }) {
  const racks = useSimStore(s => s.sim?.facility?.racks) ?? RACK_BLOCKS
  return (
    <>
      {(["pickup", "destination"] as const).flatMap((kind) =>
        selection[kind].map((location) => {
          const id = location.location_id || location.zone_id || location.label
          const selected = selection.selected[kind] === id
          const rack = kind === "pickup" ? racks.find(({ id }) => `RACK-${id}` === location.rack_id) : undefined
          const anchor = rack ? gridToWorld((rack.rect.rowMin + rack.rect.rowMax) / 2,
            (rack.rect.colMin + rack.rect.colMax) / 2) : location
          return (
            <button key={`${kind}-${id}`} data-location={kind}
                data-x={anchor.x} data-y={rack ? (rack.levels ?? 3)*1.4+0.6 : 0.7} data-z={anchor.z} type="button" aria-label={`Select ${kind} ${location.label}`} aria-pressed={selected}
                title={location.label}
                className={`absolute left-0 top-0 pointer-events-auto whitespace-nowrap rounded border px-1 py-0.5 text-[10px] font-semibold hover:bg-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-yellow-300 ${selected ? "border-white bg-cyan-800 text-white" : kind === "pickup" ? "border-amber-400 bg-slate-950 text-amber-300" : "border-cyan-400 bg-slate-950 text-cyan-300"}`}
                onPointerDown={e => { e.currentTarget.dataset.start = e.clientX + "," + e.clientY }}
                onPointerCancel={e => { delete e.currentTarget.dataset.start }}
                onClick={e => {
                  const [x,y] = (e.currentTarget.dataset.start || "").split(",").map(Number)
                  if (!e.detail || Math.hypot(e.clientX-x, e.clientY-y) < 5) selection.pick(kind, location)
                }}>
                {(location.short_label || location.label).replace(/^Storage Rack /, "").replace("DELIVERY-ZONE-", "DZ-")}
              </button>
          )
        })
      )}
    </>
  )
}

function MarkerLayout({ layer }: { layer: React.RefObject<HTMLDivElement> }) {
  const last = useMemo(() => new THREE.Matrix4(), [])
  const point = useMemo(() => new THREE.Vector3(), [])
  const previous = useRef("")
  useFrame(({ camera, size }) => {
    if (!layer.current) return
    const nodes = Array.from(layer.current.querySelectorAll<HTMLButtonElement>("button[data-location]"))
    if (!nodes.length) return
    const key = [size.width, size.height, ...nodes.map(n => [n.ariaPressed,n.dataset.x,n.dataset.y,n.dataset.z].join(","))].join("/")
    if (key === previous.current && last.equals(camera.matrixWorld)) return
    previous.current = key
    last.copy(camera.matrixWorld)
    nodes.sort((a,b) => Number(b.ariaPressed === "true") - Number(a.ariaPressed === "true"))
    const sizes = nodes.map(n => [n.offsetWidth, n.offsetHeight])
    const used: DOMRect[] = []
    nodes.forEach((node, i) => {
      const [w,h] = sizes[i]
      const {x,y,z} = node.dataset
      point.set(Number(x),Number(y),Number(z)).project(camera)
      const left = Math.round((point.x + 1) * size.width / 2 - w / 2)
      let top = Math.round((1 - point.y) * size.height / 2 - h / 2)
      const intersects = (y: number) => used.some(r => r.left < left+w+2 && r.right > left-2 && r.top < y+h+2 && r.bottom > y-2)
      if (intersects(top)) {
        const offset = [top-h-3,top+h+3].find(y => y>=0 && y+h<=size.height && !intersects(y))
        if (offset !== undefined) top = offset
      }
      const box = new DOMRect(left, top, w, h)
      const overlap = intersects(top)
      const hide = Math.abs(point.z)>1 || (overlap && node.ariaPressed !== "true" && node !== document.activeElement)
      node.style.visibility = hide ? "hidden" : ""
      node.style.transform = `translate3d(${left}px,${top}px,0)`
      if (!hide) used.push(box)
    })
  })
  return null
}

function Scene({
  robots,
  showPaths,
  showLabels,
  selectedRobot,
  setSelectedRobot,
  zones,
}: {
  robots: Robot[]
  showPaths: boolean
  showLabels: boolean
  selectedRobot: string | null
  setSelectedRobot: (id: string | null) => void
  zones: Zone[]
}) {
  return (
    <>
      <StaticEnvironment zones={zones} />

      {showPaths && robots.map((r) => (
        <RobotPath key={`path-${r.robot_id}`} robot={r} showPaths={showPaths} />
      ))}
      {robots.map((r, index) => (
        <RobotModel
          key={r.robot_id}
          robot={r}
          raisedLabel={robots.some((other, i) => i < index &&
            Math.abs(other.row - r.row) <= 1 && Math.abs(other.col - r.col) <= 5)}
          selected={selectedRobot === r.robot_id}
          showLabels={showLabels}
          onSelect={(id) => setSelectedRobot(selectedRobot === id ? null : id)}
        />
      ))}

    </>
  )
}

// ---------- WebGL safety / diagnostics ----------
function supportsWebGL(): boolean {
  if (typeof window === "undefined") return true
  try {
    const canvas = document.createElement("canvas")
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl")
    if (!gl) return false
    // Release the probe context immediately so we do not count against the
    // browser's (small) live-context budget before the real canvas starts.
    const lose = (gl as WebGLRenderingContext).getExtension("WEBGL_lose_context")
    lose?.loseContext()
    return true
  } catch {
    return false
  }
}

function SceneFallback({ title, detail, onRetry }: { title: string; detail: string; onRetry?: () => void }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-graphite px-6 text-center text-slate-300">
      <div className="text-sm font-semibold text-rose-400">{title}</div>
      <p className="max-w-md text-xs leading-relaxed text-slate-400">{detail}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
        >
          Reload 3D scene
        </button>
      )}
    </div>
  )
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; onError: (message: string) => void },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    // Keep the rest of the dashboard alive: the failure is contained to the
    // canvas subtree instead of unmounting the whole app.
    this.props.onError(error?.message || "Unknown 3D rendering error")
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Marks the canvas as ready after the first real frame has been drawn. */
function FirstFrameProbe({ onReady }: { onReady: () => void }) {
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    onReady()
  })
  return null
}

export interface RobotDiagnostic {
  robot_id: string
  /** `ready` = procedural model mounted and driven by backend telemetry. */
  model: "ready" | "missing"
  /** True when the robot's world position is inside the camera frustum. */
  visible: boolean
  x: number
  z: number
  row: number
  col: number
  state: string
}

/**
 * Samples which canonical robots are currently rendered and on-screen. This is
 * a diagnostic only — it never creates robots that the backend did not send.
 */
function RobotVisibilityProbe({
  robots,
  onSample,
}: {
  robots: Robot[]
  onSample: (rows: RobotDiagnostic[]) => void
}) {
  const camera = useThree((s) => s.camera)
  const elapsed = useRef(0)
  const frustum = useMemo(() => new THREE.Frustum(), [])
  const matrix = useMemo(() => new THREE.Matrix4(), [])
  const point = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    elapsed.current += delta
    if (elapsed.current < 0.5) return
    elapsed.current = 0
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix)
    const byId = new Map(robots.map((r) => [r.robot_id, r]))
    const rows: RobotDiagnostic[] = FLEET_IDS.map((id) => {
      const robot = byId.get(id)
      if (!robot) {
        return { robot_id: id, model: "missing", visible: false, x: NaN, z: NaN, row: -1, col: -1, state: "MISSING" }
      }
      point.set(robot.x, 0.9, robot.z)
      return {
        robot_id: id,
        model: "ready",
        visible: frustum.containsPoint(point),
        x: robot.x,
        z: robot.z,
        row: robot.row,
        col: robot.col,
        state: robot.state,
      }
    })
    onSample(rows)
  })
  return null
}

export interface LocationSelection {
  pickup: WarehouseDestination[]
  destination: WarehouseDestination[]
  selected: Record<"pickup" | "destination", string | undefined>
  pick: (kind: "pickup" | "destination", location: WarehouseDestination) => void
}

export default function InteractiveWarehouse({
  onDiagnostics,
  selection,
}: {
  onDiagnostics?: (rows: RobotDiagnostic[]) => void
  selection?: LocationSelection
} = {}) {
  // Narrow selectors: the canvas must not re-render when unrelated store slices
  // (logs, stats, sidebar, connection state) change.
  const robots = useSimStore((s) => s.robots)
  const showPaths = useSimStore((s) => s.showPaths)
  const showLabels = useSimStore((s) => s.showLabels)
  const selectedRobot = useSimStore((s) => s.selectedRobot)
  const setSelectedRobot = useSimStore((s) => s.setSelectedRobot)
  const [zones, setZones] = useState<Zone[]>([])
  const [visible, setVisible] = useState(() => typeof document === "undefined" || !document.hidden)
  const markerLayer = useRef<HTMLDivElement>(null)
  const [webglOk] = useState(supportsWebGL)
  const [ready, setReady] = useState(false)
  const [fatal, setFatal] = useState<string | null>(null)
  const [sceneKey, setSceneKey] = useState(0)
  const [fps, setFps] = useState<number | null>(null)
  const devMode = import.meta.env.DEV && new URLSearchParams(location.search).has("fps")

  const retryScene = useCallback(() => {
    setFatal(null)
    setReady(false)
    setSceneKey((k) => k + 1)
  }, [])

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden)
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [])

  useEffect(() => {
    listLocations()
      .then((rows) => setZones(Array.isArray(rows) ? rows.filter((z: Zone) => !z.zone_id.startsWith("BUFFER")) : []))
      .catch(() => {})
  }, [])

  if (!webglOk || fatal) {
    return (
      <SceneFallback
        title={webglOk ? "3D view stopped" : "WebGL is not available"}
        detail={
          webglOk
            ? `${fatal} The simulation keeps running in the backend; you can retry the 3D view or use the dashboard pages.`
            : "Your browser or graphics driver could not create a WebGL context. Enable hardware acceleration / WebGL, or use a recent Chrome, Edge or Firefox build. The rest of the dashboard remains usable."
        }
        onRetry={webglOk ? retryScene : undefined}
      />
    )
  }

  return (
    <div className="relative h-full w-full">
      <SceneErrorBoundary key={sceneKey} onError={(message) => setFatal(message)}>
        <Canvas
          key={sceneKey}
          shadows
          frameloop="demand"
          dpr={[1, 1.35]}
          performance={{ min: 0.5 }}
          camera={{ position: [0, 105, 68], fov: 58, near: 0.1, far: 1500 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping
            gl.toneMappingExposure = 1.25
            gl.shadowMap.type = THREE.PCFSoftShadowMap
            gl.domElement.addEventListener("webglcontextlost", (event) => {
              if (!gl.domElement.isConnected) return
              // Do not let the browser silently freeze on a dead drawing buffer.
              event.preventDefault()
              setFatal("The WebGL context was lost.")
            }, { once: true })
          }}
        >
          <OrbitControls
            makeDefault

            screenSpacePanning={false}
            enablePan
            enableZoom
            enableRotate
            rotateSpeed={0.55}
            minDistance={14}
            maxDistance={400}
            maxPolarAngle={1.13}
            minPolarAngle={0.0001}
            dampingFactor={0.08}
            enableDamping
          />
          <RenderScheduler active={visible} />
          <FirstFrameProbe onReady={() => setReady(true)} />
          {onDiagnostics && <RobotVisibilityProbe robots={robots} onSample={onDiagnostics} />}
          {devMode && <FpsProbe enabled={visible} onSample={setFps} />}
          <CameraRig robots={robots} selectedRobotId={selectedRobot} />
          {selection && <MarkerLayout layer={markerLayer} />}
          <SceneMaterials>
            <Scene
              robots={robots}
              showPaths={showPaths}
              showLabels={showLabels}
              selectedRobot={selectedRobot}
              setSelectedRobot={setSelectedRobot}
              zones={zones}
            />
          </SceneMaterials>
        </Canvas>
      </SceneErrorBoundary>

      {selection && (
        <div ref={markerLayer} className="absolute inset-0 z-10 overflow-hidden pointer-events-none">
          <LocationButtons selection={selection} />
        </div>
      )}
      {!ready && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-graphite/80 backdrop-blur-sm">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400" />
          <div className="text-xs font-medium tracking-wide text-gray-200">Initializing 3D warehouse…</div>
        </div>
      )}

      {devMode && fps !== null && (
        <div className="pointer-events-none absolute left-3 top-3 z-30 rounded bg-black/60 px-2 py-1 font-mono text-[10px] text-emerald-300">
          {fps} fps
        </div>
      )}
    </div>
  )
}
