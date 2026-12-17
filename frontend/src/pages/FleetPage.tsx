import { useEffect, useMemo, useState } from "react"
import { useSimStore } from "@/store/simulation"
import { useNavigate } from "react-router-dom"
import { getDashboardStats, simState } from "@/services/api"
import { Panel, SectionTitle, Divider, StatCard, Btn, Badge } from "@/components/ui"
import { robotColor } from "@/lib/robotVisuals"
import {
  Bot, Activity, Battery, MapPin, Clock, Wifi, Package, RefreshCw,
  Navigation, Gauge, Radio, Crosshair, Route as RouteIcon,
} from "lucide-react"

const STATE_META: Record<string, { cls: string; dot: string }> = {
  IDLE: { cls: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", dot: "bg-emerald-400" },
  BIDDING: { cls: "bg-sky-500/20 text-sky-400 border border-sky-500/30", dot: "bg-sky-400" },
  ASSIGNED: { cls: "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30", dot: "bg-cyan-400" },
  MOVING_TO_PICKUP: { cls: "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30", dot: "bg-cyan-400" },
  PICKING: { cls: "bg-teal-500/20 text-teal-400 border border-teal-500/30", dot: "bg-teal-400" },
  MOVING_TO_DELIVERY: { cls: "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30", dot: "bg-cyan-300" },
  DELIVERING: { cls: "bg-blue-500/20 text-blue-300 border border-blue-500/30", dot: "bg-blue-300" },
  WAITING: { cls: "bg-amber-500/20 text-amber-400 border border-amber-500/30", dot: "bg-amber-400" },
  REROUTING: { cls: "bg-orange-500/20 text-orange-400 border border-orange-500/30", dot: "bg-orange-400" },
  CHARGING: { cls: "bg-purple-500/20 text-purple-400 border border-purple-500/30", dot: "bg-purple-400" },
  FAILED: { cls: "bg-rose-600/20 text-rose-400 border border-rose-600/30", dot: "bg-rose-500" },
  OFFLINE: { cls: "bg-gray-500/20 text-gray-400 border border-gray-500/30", dot: "bg-gray-500" },
}

function meta(state: string) {
  return STATE_META[state] || { cls: "bg-gray-500/20 text-gray-400 border border-gray-500/30", dot: "bg-gray-500" }
}

export default function FleetPage() {
  const { robots, selectedRobot, setSelectedRobot, sim, setState } = useSimStore()
  const navigate = useNavigate()

  const [tab, setTab] = useState<"overview" | "monitor">("overview")

  const refresh = () => {

    simState().then(setState).catch(() => {})
  }

  useEffect(() => {
    refresh()
  }, [])

  const [query,setQuery] = useState("")
  const [sort,setSort] = useState("id")
  const matches = robots.filter(r => [r.robot_id,r.state,r.current_task_id,r.communication_status].join(" ").toLowerCase().includes(query.toLowerCase().trim()))
    .sort((a,b) => sort==="battery" ? a.battery-b.battery : sort==="state" ? a.state.localeCompare(b.state) : a.robot_id.localeCompare(b.robot_id))
  const busy = robots.filter((r) => r.state !== "IDLE" && r.state !== "FAILED" && r.state !== "OFFLINE" && r.state !== "CHARGING").length
  const online = robots.filter((r) => r.communication_status === "online").length

  return (
    <div className="h-full w-full overflow-y-auto p-6">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Fleet Management</h1>
          <p className="text-sm text-gray-400">
            Select a robot to inspect its route, battery and current assignment.
          </p>
        </div>
        <div className="flex gap-2">
          <Btn onClick={refresh} variant="ghost" icon={<RefreshCw size={16} />}>Refresh</Btn>
          <Btn onClick={() => navigate("/warehouse")} variant="primary" icon={<Crosshair size={16} />}>
            Open 2D Warehouse
          </Btn>
        </div>
      </div>

      <p className="mb-4 text-sm text-gray-400">{robots.length} robots · {online} online · {robots.filter(r=>r.state==="IDLE").length} idle · {robots.filter(r=>r.state==="CHARGING").length} charging · {robots.filter(r=>r.state==="FAILED").length} failed · Mean charge {robots.length ? (robots.reduce((sum,r)=>sum+r.battery,0)/robots.length).toFixed(1)+"%" : "N/A"}</p>
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => setTab("overview")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
            tab === "overview" ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50" : "border-steel/40 text-gray-400 hover:text-white"
          }`}
        >
          Fleet Overview
        </button>
        <button
          onClick={() => setTab("monitor")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
            tab === "monitor" ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/50" : "border-steel/40 text-gray-400 hover:text-white"
          }`}
        >
          Robot Monitoring Center
        </button>
        <span className="ml-auto flex items-center gap-2 text-[11px] text-gray-500">
          {robots.length === 5 ? (
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-emerald-400">fleet 5/5</span>
          ) : (
            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-rose-400">fleet {robots.length}/5</span>
          )}
          {busy} working · {online}/{robots.length} online · {sim?.metrics?.collision_events ?? 0} traffic conflicts
        </span>
      </div>

      <div className="filter-row">
        <label className="field-label">Find a robot
        <input className="input-field max-w-sm" placeholder="Filter by robot, state, task or link" value={query} onChange={e=>setQuery(e.target.value)} />
        </label>
        <label className="field-label">Sort by
        <select aria-label="Sort robots" className="input-field max-w-xs" value={sort} onChange={e=>setSort(e.target.value)}>
          <option value="id">Robot ID</option><option value="battery">Lowest battery first</option><option value="state">State</option>
        </select>
        </label>
        <span className="text-xs text-gray-400">{matches.length} of {robots.length} robots</span>
      </div>
      {!matches.length && <p className="text-sm mb-3 text-gray-400">No matching robots.</p>}
      {tab === "overview" ? (
        <>
          <Panel className="overflow-auto">
            <table className="w-full text-left text-xs">
              <thead><tr>{["Robot","State","Charge","Grid","Task","Destination","Link","Distance"].map(col=><th key={col}>{col}</th>)}</tr></thead>
              <tbody>{matches.map(r=><tr key={r.robot_id} className={selectedRobot===r.robot_id?"bg-steel/30":"border-t border-steel/30"}>
                <td><button aria-pressed={selectedRobot===r.robot_id} className="font-mono font-semibold underline underline-offset-4 whitespace-nowrap" onClick={()=>setSelectedRobot(selectedRobot===r.robot_id?null:r.robot_id)}>
                  <span className="inline-block h-2 w-2 rounded-sm mr-2" style={{backgroundColor:robotColor(r)}}/>{r.robot_id}
                </button></td>
                <td>{r.state}</td><td>{r.battery.toFixed(1)}%</td><td className="font-mono">{r.row}, {r.col}</td>
                <td>{r.current_task_id || "Unassigned"}</td><td>{r.delivery_label || "None"}</td><td>{r.communication_status}</td><td>{r.distance_travelled.toFixed(1)} m</td>
              </tr>)}</tbody>
            </table>
          </Panel>
          {selectedRobot && (
            <div className="mt-6">
              <RobotMonitor robotId={selectedRobot} onClose={() => setSelectedRobot(null)} onFocus={() => navigate("/warehouse")} />
            </div>
          )}
        </>
      ) : (
        <>
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {matches.map((r) => (
              <RobotCard
                key={r.robot_id}
                robot={r}
                selected={selectedRobot === r.robot_id}
                onClick={() => setSelectedRobot(selectedRobot===r.robot_id ? null : r.robot_id)}
              />
            ))}
            {robots.length === 0 && (
              <Panel className="p-6 text-sm text-gray-400">Waiting for robot telemetry from the simulation…</Panel>
            )}
          </div>
          {selectedRobot && (
            <div className="mt-6">
              <RobotMonitor robotId={selectedRobot} onClose={() => setSelectedRobot(null)} onFocus={() => navigate("/warehouse")} />
            </div>
          )}
        </>
      )}
    </div>
  )
}

function RobotCard({ robot, selected, onClick }: { robot: any; selected: boolean; onClick: () => void }) {
  const m = meta(robot.state)
  const route = robot.route || []
  const progress = route.length > 1 ? Math.min(100, (robot.route_index / (route.length - 1)) * 100) : 0
  const hbAge = robot.last_heartbeat ? Math.max(0, Date.now() / 1000 - robot.last_heartbeat) : null
  return (
    <Panel
      className={`p-4 cursor-pointer transition-all ${selected ? "border-cyan-500/70 shadow-[0_0_24px_rgba(0,212,255,0.12)]" : "hover:border-cyan-500/40"}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${m.dot}`} />
          <div>
            <div className="flex items-center gap-1.5 font-bold text-white">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: robotColor(robot) }} />
              {robot.robot_id}
            </div>
            <div className="text-[10px] text-gray-500">AMR telemetry</div>
          </div>
        </div>
        <Badge className={m.cls}>{robot.state}</Badge>
      </div>

      <div className={`rounded-lg border p-2 mb-3 text-[11px] font-mono ${
        robot.state === "FAILED" || robot.state === "OFFLINE" ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
        : robot.state === "WAITING" ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
        : robot.state === "CHARGING" ? "border-purple-500/40 bg-purple-500/10 text-purple-300"
        : "border-cyan-500/30 bg-cyan-500/5 text-cyan-300"
      }`}>
        {robot.activity || robot.state}
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
        <Row icon={<MapPin size={11} />} label="Pos" value={`X ${robot.x.toFixed(1)} · Z ${robot.z.toFixed(1)}`} />
        <Row icon={<Navigation size={11} />} label="Grid" value={`R${robot.row} C${robot.col}`} />
        <Row icon={<Navigation size={11} />} label="Dir" value={robot.direction?.replace("—","Stopped") || "Stopped"} />
        <Row icon={<Gauge size={11} />} label="Speed" value={`${(robot.actual_speed ?? 0).toFixed(2)} m/s`} />
        <Row icon={<Battery size={11} />} label="Battery" value={`${robot.battery.toFixed(1)}%`} />
        <Row icon={<Activity size={11} />} label="Health" value={robot.health} />
        <Row icon={<Package size={11} />} label="Task" value={robot.current_task_id || "None"} />
        <Row icon={<Package size={11} />} label="Cargo" value={robot.cargo_id || "None"} />
        <Row icon={<MapPin size={11} />} label="Pickup" value={robot.pickup_row != null ? `R${robot.pickup_row} C${robot.pickup_col}` : "N/A"} />
        <Row icon={<MapPin size={11} />} label="Dest" value={robot.delivery_label || "None"} />
        <Row icon={<RouteIcon size={11} />} label="Left" value={`${(robot.remaining_distance ?? 0).toFixed(1)} m`} />
        <Row icon={<Clock size={11} />} label="ETA" value={robot.eta_seconds != null ? `${robot.eta_seconds.toFixed(0)} s` : "N/A"} />
        <Row icon={<RouteIcon size={11} />} label="Travelled" value={`${robot.distance_travelled.toFixed(1)} m`} />
        <Row icon={<Wifi size={11} />} label="Comms" value={`${robot.communication_status} · ${(robot.latency_ms ?? 0).toFixed(0)} ms`} />
        <Row icon={<Radio size={11} />} label="Heartbeat" value={hbAge != null ? `${hbAge.toFixed(1)} s ago` : "Unknown"} />
        <Row icon={<Activity size={11} />} label="State for" value={`${(robot.state_since ?? 0).toFixed(0)} s`} />
      </div>

      <div className="mt-3">
        <div className="flex justify-between text-[9px] uppercase tracking-wider text-gray-500 mb-1">
          <span>Route progress</span>
          <span>{route.length ? `${Math.min(robot.route_index + 1, route.length)} / ${route.length}` : "idle"}</span>
        </div>
        <div className="h-1.5 rounded bg-steel/30 overflow-hidden">
          <div className="h-full bg-cyan-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </Panel>
  )
}

function RobotMonitor({ robotId, onClose, onFocus }: { robotId: string; onClose: () => void; onFocus: () => void }) {
  const robot = useSimStore((s) => s.robots.find((r) => r.robot_id === robotId))
  if (!robot) {
    return (
      <Panel className="p-5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-white">Robot details · {robotId}</span>
          <Btn onClick={onClose} size="small" variant="ghost">Close</Btn>
        </div>
        <div className="text-sm text-gray-400 mt-2">No telemetry for this robot yet.</div>
      </Panel>
    )
  }

  const route = robot.route || []
  const progress = route.length > 1 ? Math.min(100, (robot.route_index / (route.length - 1)) * 100) : 0
  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <Activity size={20} className="text-cyan-400" />
          <div>
          <div className="font-bold text-white">Robot details · {robot.robot_id}</div>
            <div className="text-xs text-gray-500">{robot.activity || robot.name}</div>
          </div>
        </div>
        <div className="flex gap-2">
          <Btn onClick={onFocus} size="small" variant="primary" icon={<Crosshair size={14} />}>Focus on map</Btn>
          <Btn onClick={onClose} size="small" variant="ghost">Close</Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2 mb-4">
        <InfoTile label="State" value={robot.state} />
        <InfoTile label="Activity" value={robot.activity || robot.state} />
        <InfoTile label="Operational status" value={robot.health} />
        <InfoTile label="X coordinate" value={robot.x.toFixed(2)} />
        <InfoTile label="Z coordinate" value={robot.z.toFixed(2)} />
        <InfoTile label="Grid row" value={String(robot.row)} />
        <InfoTile label="Grid column" value={String(robot.col)} />
        <InfoTile label="Direction" value={robot.direction?.replace("—","Stopped") || "Stopped"} />
        <InfoTile label="Speed" value={`${(robot.actual_speed ?? 0).toFixed(2)} m/s`} />
        <InfoTile label="Battery" value={`${robot.battery.toFixed(1)}%`} />
        <InfoTile label="Task ID" value={robot.current_task_id || "None"} />
        <InfoTile label="Cargo" value={robot.cargo_id || "None"} />
        <InfoTile label="Pickup" value={robot.pickup_row != null ? `R${robot.pickup_row} C${robot.pickup_col}` : "N/A"} />
        <InfoTile label="Destination" value={robot.delivery_label || "None"} />
        <InfoTile label="Route waypoints" value={String(route.length)} />
        <InfoTile label="Distance travelled" value={`${robot.distance_travelled.toFixed(2)} m`} />
        <InfoTile label="Remaining" value={`${(robot.remaining_distance ?? 0).toFixed(2)} m`} />
        <InfoTile label="ETA" value={robot.eta_seconds != null ? `${robot.eta_seconds.toFixed(1)} s` : "N/A"} />
        <InfoTile label="Communication" value={robot.communication_status} />
        <InfoTile label="Last heartbeat" value={robot.last_heartbeat ? new Date(robot.last_heartbeat * 1000).toLocaleTimeString() : "Unknown"} />
        <InfoTile label="Completed" value={String(robot.tasks_completed)} />
        <InfoTile label="Failures" value={String(robot.failures)} />
        <InfoTile label="Energy" value={`${robot.total_energy_consumed.toFixed(2)} kWh`} />
        <InfoTile label="Messages" value={`${robot.messages_sent ?? 0}↑ ${robot.messages_received ?? 0}↓`} />
      </div>

      <div className="mb-4">
        <div className="flex justify-between text-[10px] text-gray-500 uppercase tracking-wider mb-1">
          <span>Route progress</span>
          <span>{route.length ? `${Math.min(robot.route_index + 1, route.length)} / ${route.length} waypoints` : "no active route"}</span>
        </div>
        <div className="h-2 rounded bg-steel/30 overflow-hidden">
          <div className="h-full bg-cyan-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Battery</div>
          <div className="h-3 rounded bg-steel/30 overflow-hidden">
            <div
              className={`h-full ${robot.battery < 25 ? "bg-rose-500" : robot.battery < 55 ? "bg-amber-500" : "bg-emerald-500"}`}
              style={{ width: `${robot.battery}%` }}
            />
          </div>
          <div className="mt-3 text-[10px] text-gray-500 uppercase tracking-wider mb-1">Activity timeline</div>
          <div className="max-h-56 overflow-y-auto rounded border border-steel/30 bg-black/30 p-2 font-mono text-[10px] text-gray-400 space-y-1">
            {(robot.activity_timeline || []).slice(-24).reverse().map((line, i) => (
              <div key={i}>{line}</div>
            ))}
            {(!robot.activity_timeline || robot.activity_timeline.length === 0) && <div>No activity yet.</div>}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Remaining route</div>
          <div className="max-h-[268px] overflow-y-auto rounded border border-steel/30 bg-black/30 p-2 font-mono text-[10px] text-gray-400 space-y-1">
            {route.slice(robot.route_index, robot.route_index + 18).map((wp, i) => (
              <div key={i} className={i === 0 ? "text-cyan-400" : ""}>
                t{wp.t} → R{wp.row} C{wp.col} ({wp.x.toFixed(1)}, {wp.z.toFixed(1)})
              </div>
            ))}
            {route.length === 0 && <div>No active route.</div>}
          </div>
        </div>
      </div>
    </Panel>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[9px] text-gray-500 uppercase tracking-wider">{label}</div>
      <div className="text-xs text-gray-300 font-mono truncate max-w-[150px]">{value}</div>
    </div>
  )
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="text-gray-500 shrink-0">{icon}</span>
      <span className="text-gray-500 shrink-0">{label}</span>
      <span className="text-gray-300 font-mono truncate ml-auto" title={value}>{value}</span>
    </div>
  )
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-steel/30 bg-black/30 p-2">
      <div className="text-[9px] text-gray-500 uppercase tracking-wider">{label}</div>
      <div className="text-xs font-semibold text-gray-200 font-mono truncate" title={value}>{value}</div>
    </div>
  )
}
