import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useSimStore, type ConnectionState } from "@/store/simulation"
import Warehouse2D, { RobotTelemetry, type WarehouseDestination } from "@/warehouse/Warehouse2D"
import InteractiveWarehouse from "@/warehouse/WarehouseScene"
import CameraButtons from "@/warehouse/CameraButtons"
import { createDelivery, listInventory, listWarehouseLocations } from "@/services/api"
import { robotColor } from "@/lib/robotVisuals"
import { Panel, Btn, SectionTitle, Divider } from "@/components/ui"
import type { InventoryItem } from "@/types"
import {
  Plus, MapPin, ShieldAlert, Bot as BotIcon, Package, Radio,
  CheckCircle2, CircleDot, Truck, Waypoints, AlertTriangle
} from "lucide-react"

const CONNECTION_META: Record<ConnectionState, { label: string; dot: string; text: string; border: string }> = {
  connected: { label: "Connected", dot: "bg-emerald-400", text: "text-emerald-400", border: "border-emerald-500/40 bg-emerald-500/5" },
  connecting: { label: "Connecting", dot: "bg-amber-400 animate-pulse", text: "text-amber-400", border: "border-amber-500/40 bg-amber-500/5" },
  reconnecting: { label: "Reconnecting", dot: "bg-amber-400 animate-pulse", text: "text-amber-400", border: "border-amber-500/40 bg-amber-500/5" },
  disconnected: { label: "Disconnected", dot: "bg-rose-500", text: "text-rose-400", border: "border-rose-500/40 bg-rose-500/5" },
}

const DELIVERY_PROGRESS: Record<string, string> = {
  ASSIGNED: "Assigned",
  MOVING_TO_PICKUP: "Travelling to pickup",
  PICKING: "Collecting package",
  MOVING_TO_DELIVERY: "Travelling to delivery",
  DELIVERING: "Unloading package",
  COMPLETED: "Completed",
}

const stateText = (state: string) => {
  switch (state) {
    case "IDLE": return "text-emerald-400"
    case "MOVING_TO_PICKUP":
    case "MOVING_TO_DELIVERY":
    case "DELIVERING":
    case "PICKING":
    case "ASSIGNED": return "text-cyan-400"
    case "WAITING": return "text-amber-400"
    case "CHARGING": return "text-purple-400"
    case "FAILED":
    case "OFFLINE": return "text-rose-400"
    default: return "text-gray-400"
  }
}

const eventColor = (type: string) => {
  if (type.includes("COLLISION") || type.includes("FAIL")) return "text-rose-400"
  if (type.includes("REDISTRIBUT") || type.includes("CANCEL") || type.includes("WAIT")) return "text-amber-400"
  if (type.includes("ASSIGNED") || type.includes("APPROV") || type.includes("COMPLETED") || type.includes("PICKUP")) return "text-emerald-400"
  if (type.includes("BID") || type.includes("DISPATCH") || type.includes("PEER")) return "text-cyan-400"
  return "text-gray-400"
}

export default function WarehousePage() {
  const { fullscreen, toggleFullscreen } = useSimStore()
  useEffect(() => {
    if (!fullscreen) return
    const exit = (e: KeyboardEvent) => { if (e.key === "Escape") toggleFullscreen() }
    window.addEventListener("keydown", exit)
    return () => {
      window.removeEventListener("keydown", exit)
      useSimStore.setState({ fullscreen: false })
    }
  }, [fullscreen, toggleFullscreen])
  const [markers, setMarkers] = useState(true)
  const [view, setView] = useState<"2D" | "3D">("2D")
  const navigate = useNavigate()
  const {
    robots, tasks, sim, connected, connectionState,
    setSelectedRobot, selectedRobot, showPaths, togglePaths,
    showLabels, toggleLabels,
  } = useSimStore()

  const [locations, setLocations] = useState<WarehouseDestination[]>([])
  const [pickupLocations, setPickupLocations] = useState<WarehouseDestination[]>([])
  const [inventoryFallback, setInventoryFallback] = useState<InventoryItem[]>([])
  const [selectedItemId, setSelectedItemId] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [priority, setPriority] = useState(3)
  const [deadline, setDeadline] = useState("")
  const [destination, setDestination] = useState<WarehouseDestination | null>(null)
  const [pickup, setPickup] = useState<WarehouseDestination | null>(null)
  const [creating, setCreating] = useState(false)
  const [trackedTaskId, setTrackedTaskId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [locationFailed, setLocationFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    listWarehouseLocations().then((data) => {
      if (!active) return
      const destinations = data?.destinations?.filter((location: WarehouseDestination) => !location.zone_id?.startsWith("BUFFER"))
      if (!data?.pickup?.length || !destinations?.length) {
        setLocationFailed(true)
        return
      }
      setPickupLocations(data.pickup)
      setLocations(destinations)
    }).catch(() => { if (active) setLocationFailed(true) })
    return () => { active = false }
  }, [attempt])

  useEffect(() => {
    listInventory().then((rows) => setInventoryFallback(rows || [])).catch(() => {})
  }, [])


  const inventory: InventoryItem[] = sim?.inventory?.length ? sim.inventory : inventoryFallback
  const product = inventory.find((item) => item.item_id === selectedItemId) || null

  useEffect(() => {
    if (!selectedItemId && inventory.length > 0) setSelectedItemId(inventory[0].item_id)
    if (selectedItemId && pickupLocations.length > 0) {
      const match = pickupLocations.find((p: any) => p.item_id === selectedItemId)
      if (match && (!pickup || pickup.item_id !== selectedItemId)) setPickup(match)
    }
  }, [inventory, selectedItemId, pickupLocations])

  const trackedTask = useMemo(
    () => (trackedTaskId ? tasks.find((t) => t.task_id === trackedTaskId) || null : null),
    [tasks, trackedTaskId]
  )
  const assignedRobot = useMemo(() => {
    if (!trackedTask) return null
    return (
      robots.find((r) => r.robot_id === trackedTask.assigned_robot_id) ||
      robots.find((r) => r.current_task_id === trackedTask.task_id) ||
      null
    )
  }, [robots, trackedTask])

  const routeLength = assignedRobot?.route?.length || 0
  const routeIndex = assignedRobot?.route_index || 0
  const progress = trackedTask?.status === "COMPLETED"
    ? 100
    : routeLength > 1
      ? Math.round(Math.min(1, routeIndex / (routeLength - 1)) * 100)
      : trackedTask?.status === "ASSIGNED"
        ? 5
        : 0

  const bids = useMemo(
    () => (trackedTaskId
      ? (sim?.recent_events || []).filter((e) => e.task_id === trackedTaskId && /BID|ASSIGN|DISPATCH|HANDOFF/.test(e.event_type)).slice(-8)
      : []),
    [sim?.recent_events, trackedTaskId]
  )

  const events = (sim?.recent_events || []).slice(-60).reverse()
  const selected = robots.find((r) => r.robot_id === selectedRobot)
  const meta = CONNECTION_META[connectionState]
  const collisionCount = Number(sim?.metrics?.collision_events || 0)
  const activeTasks = tasks.filter((t) => !["COMPLETED", "CANCELLED"].includes(t.status))

  const pickDestination = (dest: WarehouseDestination) => {
    setDestination(dest)
    setError(null)
  }
  const pickPickup = (loc?: WarehouseDestination) => {
    if (!loc) return
    setPickup(loc)
    if (loc.item_id) setSelectedItemId(loc.item_id)
    setError(null)
  }
  const resetRequest = () => {
    setQuantity("1")
    setPriority(3)
    setDeadline("")
    setDestination(null)
    if (pickupLocations.length) pickPickup(pickupLocations[0])
    setError(null)
  }

  const handleCreate = async () => {
    if (!product || !pickup || pickup.item_id !== product.item_id) {
      setError("Select a pickup with available inventory.")
      return
    }
    if (!destination) {
      setError("Pick a delivery destination on the map or from the list.")
      return
    }
    if (creating) return
    if (deadline && !(Date.parse(deadline) > Date.now())) {
      setError("Select a deadline in the future.")
      return
    }
    const parsedQuantity = Number(quantity)
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1 || (product.available != null && parsedQuantity > product.available)) {
      setError(`Quantity must be a whole number between 1 and ${product.available}.`)
      return
    }
    setCreating(true)
    setError(null)
    try {
      const res = await createDelivery({
        cargo_name: product.name,
        cargo_type: product.category,
        quantity: parsedQuantity,
        weight: (product.weight_per_unit || 1) * parsedQuantity,
        priority,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        destination_x: destination.x,
        destination_z: destination.z,
        destination_row: destination.row,
        destination_col: destination.col,
        destination_label: destination.label,
        destination_method: "predefined",
        pickup_location_id: pickup?.location_id || pickup?.item_id,
        pickup_item_id: pickup?.item_id,
        pickup_rack_id: pickup?.rack_id,
        item_id: product.item_id,
      })
      setTrackedTaskId(res.task_id)
      if (sim && !sim.running) {
        try { await (await import("@/services/api")).simStart(sim.mode) }
        catch { setError("Delivery queued. Start the simulation to dispatch it.") }
      }
    } catch (e: any) {
      setError(e?.message || "Failed to create delivery")
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="h-full w-full flex flex-col overflow-auto">
      <div className="flex-1 flex flex-col lg:flex-row lg:min-h-0">
        {/* Map */}
        <div className={`min-w-0 p-3 flex flex-col gap-2 ${fullscreen ? "fixed inset-0 z-50 bg-graphite overflow-y-auto" : "flex-1"}`}>
          <div className="map-toolbar flex flex-wrap items-center gap-2">
            <h1 className="sr-only">Live warehouse</h1>
            {(["2D", "3D"] as const).map((mode) => (
              <button type="button" key={mode} aria-pressed={view === mode} onClick={() => setView(mode)}
                className={`rounded border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-cyan-300 ${view === mode ? "border-cyan-400 text-cyan-300" : "border-steel text-gray-300"}`}>
                {mode} warehouse
              </button>
            ))}
            <span className="ml-auto text-sm text-gray-400">{!pickup ? "Choose a pickup rack" : !destination ? "Choose a destination" : "Review delivery details"}</span>
            {view === "3D" && <button className="btn-ghost text-xs" aria-pressed={markers} onClick={() => setMarkers(!markers)}>{markers ? "Hide" : "Show"} markers</button>}
            {fullscreen && <button className="btn-ghost ml-auto" onClick={toggleFullscreen}>Exit full screen</button>}

          </div>
          <div className="relative min-h-[420px] flex-1 rounded-lg overflow-hidden">
          {view === "2D" ? <Warehouse2D
            className="h-full w-full"
            destinations={locations}
            pickupLocations={pickupLocations}
            activePickup={pickup}
            activeDestination={destination}
            onPickPickup={pickPickup}
            onPickDestination={pickDestination}
          /> : <>
            <InteractiveWarehouse selection={!markers ? undefined : {
              pickup: pickupLocations,
              destination: locations,
              selected: { pickup: pickup?.location_id, destination: destination?.location_id || destination?.zone_id },
              pick: (kind, location) => kind === "pickup" ? pickPickup(location) : pickDestination(location),
            }} />
          </>}

          {/* Warehouse status overlay */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-2 [&>div]:max-w-full [&>div]:flex-wrap">
            <div className={`inline-flex w-fit items-center gap-2 rounded-lg border px-3 py-1.5 text-xs backdrop-blur ${meta.border}`}>
              <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
              <span className={meta.text}>{meta.label}</span>
              <span className="text-gray-500">·</span>
              <span className="font-mono text-gray-300">{robots.length}/5 robots</span>
              {activeTasks.length > 0 && <span className="text-cyan-400">{activeTasks.length} active</span>}
            </div>
            <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-steel/40 bg-graphite/85 px-3 py-1.5 text-[10px] text-gray-400 backdrop-blur">
              <CircleDot size={12} className={collisionCount > 0 ? "text-amber-400" : "text-emerald-400"} />
              {collisionCount} traffic conflict{collisionCount === 1 ? "" : "s"}
              {view === "3D" ? <span className="hidden md:inline">· Drag to orbit · right-drag to pan · scroll to zoom</span> : "· Select a robot or location"}
            </div>
          </div>
          </div>
          {view === "3D" && <div className="camera-dock w-fit max-w-full"><CameraButtons /></div>}
        </div>

        {/* Control panel */}
        <aside className="w-full lg:w-[21rem] shrink-0 lg:overflow-y-auto border-l border-steel/40 bg-graphite/95 p-3 space-y-3">
          <div className="flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${meta.dot}`} />
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">{view} warehouse</span>
          </div>

          <SectionTitle>New delivery</SectionTitle>
          <Panel className="p-3 space-y-3">
            <div>
              <label htmlFor="inventory-product" className="mb-1 block text-[11px] text-gray-400">Inventory product</label>
              <select
                className="input-field w-full"
                id="inventory-product" value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                disabled={inventory.length === 0}
              >
                {inventory.length === 0 && <option value="">Waiting for inventory…</option>}
                {inventory.map((item) => (
                  <option key={item.item_id} value={item.item_id}>
                    {item.name} · {item.available} avail
                  </option>
                ))}
              </select>
              {product && (
                <div className="mt-1 flex items-center gap-2 text-[10px] text-gray-500">
                  <Package size={11} />
                  {product.item_id} · L{product.level} · {product.weight_per_unit} kg/unit
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-gray-400">Quantity</label>
                <input
                  aria-label="Quantity" type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-lg border border-steel/50 bg-graphite/60 px-3 py-2 text-sm text-gray-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-gray-400">Priority</label>
                <select
                  className="input-field w-full"
                  aria-label="Priority" value={priority}
                  onChange={(e) => setPriority(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-gray-400">Pickup location</label>
              <select disabled={!pickupLocations.length} aria-label="Pickup location" className="input-field w-full" value={pickup?.location_id || ""} onChange={(e) => pickPickup(pickupLocations.find((p: any) => p.location_id === e.target.value))}>
                {!pickupLocations.length && <option value="">{locationFailed ? "Locations unavailable" : "Loading pickup locations…"}</option>}
                {pickupLocations.map((loc: any) => <option key={loc.location_id} value={loc.location_id}>{loc.rack_id || loc.label} · {inventory.find(item=>item.item_id===loc.item_id)?.available ?? loc.available} avail</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-gray-400">Delivery destination</label>
              <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${destination ? "border-cyan-500/50 bg-cyan-500/5 text-cyan-300" : "border-steel/50 bg-black/20 text-gray-500"}`}>
                <MapPin size={13} />
                {destination ? `${destination.label} · R${destination.row} C${destination.col}` : "Click a marker on the map"}
              </div>
              <select disabled={!locations.length} aria-label="Delivery destination" className="input-field w-full" value={destination?.zone_id || ""} onChange={(e) => {
                setDestination(locations.find((l) => l.zone_id === e.target.value) || null)
                setError(null)
              }}>
                <option value="">Select destination…</option>
                {locations.map((loc) => <option key={loc.zone_id || loc.label} value={loc.zone_id || loc.label}>{loc.label}</option>)}
              </select>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {locations.map((loc) => (
                  <button
                    key={loc.zone_id || loc.label}
                    onClick={() => pickDestination(loc)}
                    className={`rounded border px-1.5 py-1 text-[10px] transition-colors ${
                      destination?.row === loc.row && destination?.col === loc.col
                        ? "border-cyan-500 bg-cyan-500/15 text-cyan-300"
                        : "border-steel/40 bg-black/20 text-gray-400 hover:border-cyan-500/50 hover:text-white"
                    }`}
                  >
                    {loc.label}
                  </button>
                ))}
                {locationFailed && <div role="alert" className="col-span-2 text-sm">
                  Could not load warehouse locations.
                  <button className="btn-ghost mt-2" onClick={() => { setLocationFailed(false); setAttempt(n => n + 1) }}>Retry locations</button>
                </div>}
              </div>
            </div>

            <label className="block text-[11px] text-gray-400">
              Deadline (optional)
              <input className="input-field mt-1 w-full" aria-label="Deadline" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </label>
            {error && (
              <div className="flex items-start gap-2 rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-300">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <div className="flex gap-2">
            <Btn onClick={resetRequest} variant="ghost">Reset</Btn>
            <Btn onClick={handleCreate} full variant="primary" icon={<Plus size={16} />} disabled={creating || !product || !pickup || !destination || !connected}>
              {creating ? "Creating…" : "Confirm Delivery"}
            </Btn>
            </div>
            <div className="text-center text-[10px] text-gray-500">
              The fleet assigns a robot after confirmation.
            </div>
          </Panel>

          {trackedTask && (
            <>
              <SectionTitle>Live Delivery Progress</SectionTitle>
              <Panel className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-cyan-300">{trackedTask.task_id}</span>
                  <span className={`text-[10px] font-semibold ${stateText(trackedTask.status)}`}>{DELIVERY_PROGRESS[trackedTask.status] || trackedTask.status}</span>
                  {trackedTask.package_collected_at && <span className="text-[10px] text-emerald-300">Package collected</span>}
                </div>
                <div className="text-[11px] text-gray-400">
                  {trackedTask.cargo_name} ×{trackedTask.quantity} → {trackedTask.destination_label || `R${trackedTask.destination_row} C${trackedTask.destination_col}`}
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <Truck size={12} className="text-gray-500" />
                  {assignedRobot ? (
                    <>
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: robotColor(assignedRobot) }} />
                      <span className="font-mono text-gray-200">{assignedRobot.robot_id}</span>
                      <span className={stateText(assignedRobot.state)}>{assignedRobot.state}</span>
                    </>
                  ) : (
                    <span className="text-amber-400">awaiting robot bid…</span>
                  )}
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-gray-500">
                    <span>Route progress</span>
                    <span className="font-mono text-gray-300">{progress}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-steel/40">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-[width] duration-300" style={{ width: `${progress}%` }} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 text-[10px] text-gray-500">
                  <span>Pickup <span className="font-mono text-gray-300">R{trackedTask.pickup_row ?? "?"} C{trackedTask.pickup_col ?? "?"}</span></span>
                  <span>Drop <span className="font-mono text-gray-300">R{trackedTask.destination_row ?? "?"} C{trackedTask.destination_col ?? "?"}</span></span>
                  <span>ETA <span className="font-mono text-gray-300">{assignedRobot?.eta_seconds != null ? `${assignedRobot.eta_seconds.toFixed(0)}s` : "Pending"}</span></span>
                  <span>Remaining <span className="font-mono text-gray-300">{assignedRobot?.remaining_distance != null ? `${assignedRobot.remaining_distance.toFixed(1)}m` : "Pending"}</span></span>
                </div>

                {trackedTask.ownership && (
                  <div className="rounded border border-cyan-500/30 p-2 text-xs text-gray-300">
                    Owner: {trackedTask.ownership.owner_robot_id} · assignment v{trackedTask.ownership.version}
                    <div>Acknowledged by {trackedTask.ownership.acknowledged_by.join(", ")}</div>
                  </div>
                )}
                {trackedTask.allocation_reason && <p className="text-xs text-amber-300">{trackedTask.allocation_reason}</p>}
                {!!trackedTask.bids?.length && (
                  <div className="space-y-1 text-xs text-gray-400">
                    <p>Decentralized allocation simulation · lowest estimated cost wins</p>
                    <p>Cost = 45% distance + 25% energy + 15% workload + 15% congestion (normalized). Ties use robot ID.</p>
                    {trackedTask.bids.map((bid) => (
                      <div key={bid.robot_id} className="rounded border border-steel/40 p-2">
                        <strong>{bid.robot_id}</strong> · {bid.feasible ? `Eligible · cost ${bid.bid_score}` : bid.reason}
                        {bid.feasible && <div>{Object.entries(bid.bid_factors || {}).map(([factor, value]) => `${factor}: ${value}`).join(" · ")}</div>}
                      </div>
                    ))}
                  </div>
                )}
                {bids.length > 0 && (
                  <div className="max-h-24 space-y-0.5 overflow-y-auto rounded border border-steel/30 bg-black/30 p-1.5 font-mono text-[9px]">
                    {bids.map((e, i) => (
                      <div key={`${e.timestamp}-${i}`} className="leading-snug">
                        <span className={eventColor(e.event_type)}>{e.event_type}</span>{" "}
                        {e.robot_id && <span className="text-cyan-300">{e.robot_id}</span>}{" "}
                        <span className="text-gray-500">{e.description}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </>
          )}

          <SectionTitle>Fleet Status</SectionTitle>
          <div className="grid gap-2">
            {robots.map((r) => (
              <button
                key={r.robot_id}
                onClick={() => setSelectedRobot(r.robot_id)}
                className={`flex items-center gap-3 rounded-lg border p-2 text-left transition-colors hover:bg-steel/30 ${
                  selectedRobot === r.robot_id ? "border-cyan-500 bg-cyan-500/10" : "border-steel/30 bg-black/20"
                }`}
              >
                <span className="flex h-7 w-9 items-center justify-center rounded border text-xs font-bold" style={{ borderLeft: `4px solid ${robotColor(r)}` }}>
                  {r.robot_id.replace("AMR-", "")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-gray-200">{r.robot_id}</span>
                  <span className={`block truncate text-[10px] ${stateText(r.state)}`}>
                  {r.state} · {r.direction && r.direction !== "—" ? r.direction : "Stopped"} · {(r.actual_speed ?? r.speed ?? 0).toFixed(1)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[10px] font-mono text-gray-400">{r.battery.toFixed(0)}%</span>
                  <span className="mt-1 block h-1 w-12 overflow-hidden rounded bg-steel/50">
                    <span className={`block h-full ${r.battery < 25 ? "bg-rose-500" : r.battery < 50 ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${Math.max(0, Math.min(100, r.battery))}%` }} />
                  </span>
                </span>
              </button>
            ))}
            {robots.length === 0 && <div className="text-xs text-gray-500">Waiting for live robot telemetry…</div>}
          </div>

          {selected && (
            <>
              <Divider label={`Selected · ${selected.robot_id}`} />
              <Panel className="space-y-2 p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-bold text-white">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: robotColor(selected) }} />
                    {selected.robot_id}
                  </span>
                  <span className={`text-[10px] font-mono ${stateText(selected.state)}`}>{selected.state}</span>
                </div>
                <div className="text-[11px] text-gray-400">{selected.activity || selected.name}</div>
                <RobotTelemetry robot={selected} />
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-steel/30 pt-2 text-[11px]">
                  <span className="text-gray-500">Task</span>
                  <span className="break-all text-right font-mono text-gray-300">{selected.current_task_id || "Unassigned"}</span>
                  <span className="text-gray-500">Destination</span>
                  <span className="text-right">{selected.delivery_label || (selected.target_row != null ? `R${selected.target_row} C${selected.target_col}` : "None")}</span>
                  <span className="text-gray-500">Health</span>
                  <span className={`text-right ${selected.health === "healthy" ? "text-emerald-400" : "text-rose-400"}`}>{selected.health}</span>
                  <span className="text-gray-500">Comms</span>
                  <span className={`text-right ${selected.communication_status === "online" ? "text-emerald-400" : "text-rose-400"}`}>{selected.communication_status}</span>
                  <span className="text-gray-500">Completed</span>
                  <span className="text-right font-mono text-gray-300">{selected.tasks_completed}</span>
                </div>
              </Panel>
            </>
          )}

          <SectionTitle>Live Events</SectionTitle>
          <div className="flex items-center justify-between text-[10px] text-gray-500">
            <span className="flex items-center gap-1"><Radio size={11} /> Peer-to-peer feed</span>
            <span className={collisionCount > 0 ? "text-amber-400" : "text-emerald-400"}>{collisionCount} traffic conflict{collisionCount === 1 ? "" : "s"}</span>
          </div>
          <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-steel/30 bg-black/30 p-2 font-mono text-[10px]">
            {events.map((e, i) => (
              <div key={`${e.timestamp}-${i}`} className="leading-snug">
                <span className="text-gray-600">[{new Date(e.timestamp).toLocaleTimeString()}]</span>{" "}
                <span className={eventColor(e.event_type)}>{e.event_type}</span>{" "}
                {e.robot_id && <span className="text-cyan-300">{e.robot_id}</span>}{" "}
                <span className="text-gray-400">{e.description}</span>
              </div>
            ))}
            {events.length === 0 && <div className="text-gray-500">Waiting for robot traffic…</div>}
          </div>

          <Divider label="Map controls" />
          <div className="grid gap-2">
            <Btn onClick={togglePaths} variant="ghost" size="small" icon={<Waypoints size={14} />}>
              {showPaths ? "Hide" : "Show"} navigation routes
            </Btn>
            <Btn onClick={toggleLabels} variant="ghost" size="small" icon={<BotIcon size={14} />}>
              {showLabels ? "Hide" : "Show"} robot labels
            </Btn>
          </div>

          <div className="flex gap-2 pt-1">
            <Btn onClick={() => setSelectedRobot(null)} variant="ghost" size="small" icon={<CheckCircle2 size={14} />}>
              Clear selection
            </Btn>
            <Btn onClick={() => setTrackedTaskId(null)} variant="ghost" size="small" disabled={!trackedTaskId}>
              Stop tracking
            </Btn>
          </div>

          <Divider label="Jump to" />
          <div className="flex flex-wrap gap-2">
            <Btn variant="ghost" size="small" icon={<ShieldAlert size={14} />} onClick={() => navigate("/failure-lab")}>Failure Lab</Btn>
            <Btn variant="ghost" size="small" icon={<BotIcon size={14} />} onClick={() => navigate("/fleet")}>Fleet</Btn>
          </div>
        </aside>
      </div>
    </div>
  )
}
