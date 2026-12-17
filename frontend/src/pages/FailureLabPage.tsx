/**
 * Failure Resilience Lab
 * Decentralized failure resilience monitoring with live telemetry.
 */
import { useEffect, useState, useCallback, useRef } from "react"
import { useSimStore } from "@/store/simulation"
import {
  createExperiment, listExperiments, completeExperiment,
  injectRobotFailure, recoverRobot, crashController, controllerFailover,
  simState, simPause, simResume, simStop, simSpeed,
} from "@/services/api"
import { Panel, SectionTitle, Divider, StatCard, Btn } from "@/components/ui"
import InteractiveWarehouse from "@/warehouse/WarehouseScene"
import CameraButtons from "@/warehouse/CameraButtons"
import {
  ShieldAlert, Play, Pause, RefreshCw, AlertCircle, ShieldCheck,
  Download, BarChart, Activity, Monitor, Cpu, Network, Radio, Truck, X, MessageSquare,
} from "lucide-react"

type Mode = "CENTRALIZED" | "DECENTRALIZED"

const NODE_POSITIONS = [
  { x: 20, y: 10 }, { x: 80, y: 10 }, { x: 140, y: 10 },
  { x: 50, y: 70 }, { x: 110, y: 70 },
]

export default function FailureLabPage() {
  const { setSpeed, simSpeed, setSelectedRobot, robots, sim, tasks, selectedTask, setSelectedTask } = useSimStore()
  const [trackOnly, setTrackOnly] = useState(true)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState("")
  const currentExp = sim?.metrics
  const currentMode = sim?.mode
  const selected = useSimStore(s => s.selectedRobot)
  const connected = useSimStore(s => s.connected)
  const target = robots.find(r=>r.robot_id===selected)
  const nodes = robots.map((r,i)=>({
    id:r.robot_id, label:r.robot_id, type:"robot",
    status:r.state==="FAILED" || r.state==="OFFLINE" ? "failed" : r.state==="IDLE" ? "healthy" : "active",
    x: 50+38*Math.sin(i*Math.PI*2/robots.length), y: 50-36*Math.cos(i*Math.PI*2/robots.length)
  }))
  const nodeXY = (n: typeof nodes[number]) => ({x:n.x+"%", y:n.y+"%"})
  const links = nodes.flatMap((n,i)=>nodes.slice(i+1).filter(b=>n.status!=="failed" && b.status!=="failed").map(b=>({from:n.id,to:b.id})))
  const execute = async (op:()=>Promise<unknown>) => {
    if (busy) return
    setBusy(true)
    setError("")
    try { await op() } catch (e) { setError(String(e)) } finally { setBusy(false) }
  }

  // Live robot-to-robot traffic, straight from the WebSocket state snapshot.
  const events = sim?.recent_events || []
  const logs = events.filter(e=>/FAIL|RECOVER|REDISTRIBUT|RESTOR|ASSIGN|HANDOFF|CRASH/.test(e.event_type))
    .slice(-60).reverse().map(e=>new Date(e.timestamp).toLocaleTimeString()+" · "+e.event_type+" · "+e.description)
  const tracked = tasks.find((t) => t.task_id === selectedTask)
  const feed = (selectedTask && trackOnly
    ? events.filter((e) => e.task_id === selectedTask)
    : events
  ).slice(-80).reverse()
  const commColor = (type: string) => {
    if (type.includes("COLLISION") || type.includes("FAIL")) return "text-rose-400"
    if (type.includes("HANDOFF") || type.includes("REDISTRIBUT") || type.includes("CANCEL")) return "text-amber-400"
    if (type.includes("ASSIGNED") || type.includes("COMPLETED") || type.includes("PICKUP")) return "text-emerald-400"
    if (type.includes("BID") || type.includes("DISPATCH") || type.includes("PEER")) return "text-cyan-400"
    return "text-gray-400"
  }

  return (
    <div className="h-full w-full overflow-y-auto p-4 lg:p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <ShieldAlert size={24} className="text-cyan-400" /> Failure Resilience Lab
        </h1>
          <p className="text-sm text-gray-400">Select a simulated robot to interrupt its work or restore it. Changes affect the current run.</p>
      </div>

      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <label className="field-label">Failure target
        <select aria-label="Failure target" className="input-field max-w-xs" value={target?.robot_id || ""} onChange={e=>setSelectedRobot(e.target.value || null)}>
          <option value="">Select robot</option>
          {robots.map(r=><option key={r.robot_id} value={r.robot_id}>{r.robot_id} · {r.state} {r.current_task_id}</option>)}
        </select>
        </label>
        {target?.state === "FAILED" ?
          <Btn disabled={busy || !connected} onClick={()=>execute(()=>recoverRobot(target.robot_id))}>Restore robot</Btn> :
          <Btn variant="danger" disabled={busy || !connected || !target || target.state==="OFFLINE" || !sim?.running} onClick={()=>target && execute(()=>injectRobotFailure(target.robot_id))}>Inject robot failure</Btn>}
        {currentMode==="CENTRALIZED" && <Btn disabled={busy || !connected} onClick={()=>execute(sim?.controller.primary_healthy ? crashController : controllerFailover)}>{sim?.controller.primary_healthy ? "Fail primary controller" : "Activate backup"}</Btn>}
        {error && <span role="alert">{error}</span>}
      </div>
      <div className="grid lg:grid-cols-12 gap-6">
        {/* The warehouse gets the full row so the wide six-column layout remains readable. */}
        <div className="lg:col-span-12">
          <Panel className="p-4 h-[clamp(380px,72vh,800px)] flex flex-col">
            <SectionTitle>Fleet response · {currentMode === "CENTRALIZED" ? "Centralized" : "Decentralized"}</SectionTitle>
            <div className="flex-1 relative bg-black/40 rounded-lg border border-steel/40 overflow-hidden">
              <InteractiveWarehouse />
              <div className="absolute bottom-2 left-2 z-10">
                <CameraButtons />
              </div>
            </div>
          </Panel>

        </div>

        {/* Communication and metrics remain beside each other below the warehouse. */}
        <div className="contents">
          <Panel className="p-4 order-2 lg:col-span-6">
            <div className="flex items-center gap-2 mb-2">
              <Radio size={16} className="text-cyan-400" />
              <SectionTitle>Robot Communication</SectionTitle>
              <span className="ml-auto text-[10px] text-gray-500">Recent events</span>
            </div>
            {tracked && (
              <div className="mb-2 flex flex-wrap items-center gap-2 rounded border border-cyan-500/30 p-2 text-xs text-gray-300">
                <span>{tracked.task_id} · {tracked.status} · {tracked.assigned_robot_id || "Awaiting assignment"}</span>
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={trackOnly} onChange={(e) => setTrackOnly(e.target.checked)} />
                  This delivery only
                </label>
                <button type="button" className="ml-auto" onClick={() => setSelectedTask(null)}>Stop tracking</button>
              </div>
            )}
            <div className="max-h-64 overflow-y-auto rounded-lg border border-steel/30 bg-black/40 p-2 space-y-1 font-mono text-[10px]">
              {feed.map((e, i) => <div key={`${e.timestamp}-${i}`} className="leading-snug"><span className="text-gray-600">[{new Date(e.timestamp).toLocaleTimeString()}]</span>{" "}<span className={commColor(e.event_type)}>{e.event_type}</span>{" "}{e.robot_id && <span className="text-cyan-300">{e.robot_id}</span>}{" "}<span className="text-gray-400">{e.description}</span></div>)}
              {feed.length === 0 && <div className="text-gray-500">Start a delivery to see live robot messages.</div>}
            </div>
          </Panel>
          <Panel className="p-4 order-1 lg:col-span-12">
            <SectionTitle>Fleet availability · potential peer links</SectionTitle>
            <div className="relative w-full h-[300px] bg-black/40 rounded-lg border border-steel/40">
              {/* links */}
              <svg className="absolute inset-0 w-full h-full" pointerEvents="none">
                {links.map((l, i) => {
                  const from = nodes.find((n) => n.id === l.from)
                  const to = nodes.find((n) => n.id === l.to)
                  if (!from || !to) return null
                  const a = nodeXY(from)
                  const b = nodeXY(to)
                  return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={currentMode === "CENTRALIZED" ? "#7f8c8d" : "#00d4ff"} strokeWidth={1.5} opacity={0.35} />
                })}
              </svg>
              {/* nodes */}
              {nodes.map((n) => {
                const pos = nodeXY(n)
                return (
                  <div
                    key={n.id} role="button" tabIndex={0} onClick={()=>setSelectedRobot(n.id)} onKeyDown={e=>{if(e.key==="Enter") setSelectedRobot(n.id)}}
                    className="absolute flex flex-col items-center gap-1 cursor-pointer group"
                    style={{ left: pos.x, top: pos.y, transform: "translate(-50%, -50%)" }}
                  >
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-[10px] font-bold shadow-lg transition-all ${
                        n.status === "healthy" ? "border-emerald-400 bg-emerald-500/20 text-emerald-400" :
                        n.status === "failed" ? "border-rose-500 bg-rose-600/20 text-rose-400" :
                        n.status === "recovering" ? "border-purple-500 bg-purple-500/20 text-purple-400" :
                        "border-cyan-500 bg-cyan-500/20 text-cyan-400"
                      }`}
                    title={`${n.label} · ${n.status}`}
                    >
                      {n.type === "controller" ? (n.id === "PRIMARY" ? "C" : "B") : n.label.replace("AMR-", "")}
                    </div>
                    <span className={`text-[10px] ${n.status === "failed" ? "text-rose-400" : n.status === "recovering" ? "text-purple-400" : "text-gray-400"}`}>{n.label}</span>
                  </div>
                )
              })}
            </div>
            <div className="mt-3 flex gap-2 text-xs text-gray-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Healthy</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-cyan-400" /> Active</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" /> Failed</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500" /> Recovering</span>
            </div>
          </Panel>

          <Panel className="p-4 order-2 lg:col-span-6">
            <SectionTitle>Run metrics · latest incident times</SectionTitle>
            <div className="grid grid-cols-3 gap-3 mb-4">
              <StatCard title="Detection Time" value={currentExp?.detection_time_ms ? currentExp.detection_time_ms.toFixed(1) + " ms" : "N/A"} color="cyan" />
              <StatCard title="Recovery Time" value={currentExp?.recovery_time_ms ? currentExp.recovery_time_ms.toFixed(1) + " ms" : "N/A"} color="emerald" />
              <StatCard title="Tasks Interrupted" value={currentExp?.tasks_interrupted ?? 0} color="amber" />
              <StatCard title="Reassigned or complete" value={currentExp?.tasks_recovered ?? 0} color="emerald" />
              <StatCard title="Completed Deliveries" value={currentExp?.completed_deliveries ?? 0} color="cyan" />
              <StatCard title="Throughput / min" value={currentExp?.throughput?.toFixed(2) ?? 0} color="amber" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs p-2 rounded bg-black/30 border border-steel/30">
                <span className="text-gray-400">Avg Delivery Time</span>
                <span className="font-mono text-cyan-400">{currentExp?.avg_delivery_time?.toFixed(2) ?? 0}s</span>
              </div>
              <div className="flex justify-between text-xs p-2 rounded bg-black/30 border border-steel/30">
                <span className="text-gray-400">Total Distance</span>
                <span className="font-mono text-gray-300">{currentExp?.total_distance?.toFixed(1) ?? 0}m</span>
              </div>
              <div className="flex justify-between text-xs p-2 rounded bg-black/30 border border-steel/30">
                <span className="text-gray-400">Traffic conflicts</span>
                <span className="font-mono text-gray-300">{currentExp?.collision_events ?? 0}</span>
              </div>
              <div className="flex justify-between text-xs p-2 rounded bg-black/30 border border-steel/30">
                <span className="text-gray-400">Deadlock Events</span>
                <span className="font-mono text-gray-300">{currentExp?.deadlock_events ?? 0}</span>
              </div>
            </div>
          </Panel>

          <Panel className="p-4 order-3 lg:col-span-12">
            <SectionTitle>Failure and reassignment history</SectionTitle>
            <div className="max-h-64 overflow-y-auto space-y-1 font-mono text-xs bg-black/30 p-3 rounded border border-steel/30">
              {logs.map((l, i) => <div key={i}>{l}</div>)}
              {logs.length === 0 && <div className="text-gray-500">No failure or assignment events yet.</div>}
            </div>
          </Panel>


        </div>
      </div>

    </div>
  )
}
