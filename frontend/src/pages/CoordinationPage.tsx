import { useEffect, useMemo, useState } from "react"
import { useSimStore } from "@/store/simulation"
import { Panel, SectionTitle, Badge } from "@/components/ui"
import { Activity, Network, Bot, ShieldCheck, Cpu, CheckCircle2, XCircle, Radio } from "lucide-react"

type Ev = {
  timestamp?: string
  event_type: string
  robot_id?: string | null
  task_id?: string | null
  description?: string
  severity?: string
  data?: string | null
}

const MECHANISMS = [
  { icon: Bot, title: "Distributed Task Bidding", text: "Each agent independently scores every pending task using distance, battery, energy cost and workload, then publishes its own bid." },
  { icon: Activity, title: "MAPF Time Reservations", text: "Time-indexed cell reservations prevent same-cell and head-on conflicts before motion is committed." },
  { icon: ShieldCheck, title: "Deadlock Detection", text: "Circular-wait detection releases a victim agent; repeat conflicts hand the task to a peer." },
  { icon: Cpu, title: "Dynamic Rerouting", text: "Routes are recomputed on reservation conflicts, blocked cells and failed peers." },
]

const COLOR: Record<string, string> = {
  BID_SUBMITTED: "text-cyan-400",
  TASK_ASSIGNED: "text-emerald-400",
  TASK_REDISTRIBUTED: "text-amber-400",
  TASK_HANDOFF: "text-amber-400",
  COLLISION_AVOIDED: "text-amber-400",
  REROUTING: "text-orange-400",
  DEADLOCK_DETECTED: "text-rose-400",
  DEADLOCK_RECOVERY: "text-emerald-400",
  CENTRAL_DISPATCH: "text-cyan-400",
  NO_FEASIBLE_ROBOT: "text-rose-400",
}

export default function CoordinationPage() {
  const { robots, sim, connected } = useSimStore()
  const [query,setQuery] = useState("")
  const [, setTick] = useState(0)

  // Re-render heartbeat-age text once a second without inventing data.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])

  const events = (sim?.recent_events || []) as Ev[]
  const mode = sim?.mode || "DECENTRALIZED"

  const decisionEvents = useMemo(
    () => events.filter((e) => [e.robot_id,e.task_id,e.event_type,e.description].join(" ").toLowerCase().includes(query.trim().toLowerCase()) && [
      "BID_SUBMITTED", "TASK_ASSIGNED", "TASK_REDISTRIBUTED", "TASK_HANDOFF",
      "COLLISION_AVOIDED", "DEADLOCK_DETECTED", "DEADLOCK_RECOVERY",
      "REROUTING", "CENTRAL_DISPATCH", "NO_FEASIBLE_ROBOT",
    ].includes(e.event_type)),
    [events,query]
  )

  // Group the most recent bidding round by task and show every agent's bid so
  // the operator can verify the winner was computed, not fabricated.
  const latestRound = useMemo(() => {
    const id = [...events].reverse().find(e=>e.event_type==="BID_SUBMITTED")?.task_id
    const task = sim?.tasks.find(t=>t.task_id===id)
    if (!task?.bids?.length) return null
    const bids = task.bids.map((b:any)=>({
      robot_id:b.robot_id, score:b.bid_score, dist:b.total_distance, battery:b.battery_level,
      feasible:b.feasible, energy:b.energy_consumption, reason:b.reason
    })).sort((a,b)=> Number(b.feasible)-Number(a.feasible) || a.score-b.score || a.robot_id.localeCompare(b.robot_id))
    return {taskId:id, bids, winner:task.assigned_robot_id}
  }, [events,sim?.tasks])

  const bidCount = events.filter((e) => e.event_type === "BID_SUBMITTED").length
  const assignedCount = events.filter((e) => e.event_type === "TASK_ASSIGNED").length
  const handoffs = events.filter((e) => ["TASK_REDISTRIBUTED", "TASK_HANDOFF"].includes(e.event_type)).length
  const conflicts = events.filter((e) => e.event_type === "COLLISION_AVOIDED").length

  return (
    <div className="h-full w-full overflow-y-auto p-6">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Allocation decisions</h1>
          <p className="text-sm text-gray-400">
            Compare bids, trace task ownership and inspect handoffs between robots.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={mode === "DECENTRALIZED" ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"}>
            {mode === "DECENTRALIZED" ? "DECENTRALIZED" : "CENTRALIZED"}
          </Badge>
          <Badge className={connected ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-rose-600/20 text-rose-400 border border-rose-600/30"}>
            {connected ? "LIVE" : "OFFLINE"}
          </Badge>
        </div>
      </div>

      <div className="readings grid grid-cols-2 md:grid-cols-4 mb-5">
        <Stat label="Bids submitted" value={String(bidCount)} accent="text-cyan-400" />
        <Stat label="Assignments" value={String(assignedCount)} accent="text-emerald-400" />
        <Stat label="Conflicts avoided" value={String(conflicts)} accent="text-amber-400" />
        <Stat label="Handoffs" value={String(handoffs)} accent="text-rose-400" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Panel className="p-5">
            <div className="flex items-center gap-2 mb-1">
              <Radio size={16} className="text-cyan-400" />
              <SectionTitle>Latest Bidding Round</SectionTitle>
              {latestRound && <span className="ml-auto text-[10px] font-mono text-gray-500">{latestRound.taskId}</span>}
            </div>
            <p className="text-[11px] text-gray-500 mb-3">
              Lowest feasible cost wins. Distance 45%, energy 25%, workload 15%, congestion 15%. Robot ID breaks ties.
            </p>
            {latestRound ? (
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-left text-gray-500 border-b border-steel/40">
                      <th className="py-1.5 pr-2">Agent</th>
                      <th className="py-1.5 pr-2">Bid score</th>
                      <th className="py-1.5 pr-2">Cells</th>
                      <th className="py-1.5 pr-2">Battery</th>
                      <th className="py-1.5 pr-2">Energy</th>
                      <th className="py-1.5 pr-2">Feasible</th>
                      <th className="py-1.5">Result</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {latestRound.bids.map((b: any) => (
                      <tr key={b.robot_id} className={`border-b border-steel/20 ${b.robot_id === latestRound.winner ? "bg-emerald-500/10" : ""}`}>
                        <td className="py-1.5 pr-2 text-cyan-300">{b.robot_id}</td>
                        <td className="py-1.5 pr-2 text-gray-200">{b.score?.toFixed(4) ?? "N/A"}</td>
                        <td className="py-1.5 pr-2 text-gray-400">{b.dist ?? "N/A"}</td>
                        <td className="py-1.5 pr-2 text-gray-400">{b.battery == null ? "N/A" : b.battery+"%"}</td>
                        <td className="py-1.5 pr-2 text-gray-400">{b.energy ?? "N/A"}</td>
                        <td className="py-1.5 pr-2">
                          {b.feasible ? <CheckCircle2 size={12} className="text-emerald-400" /> : <XCircle size={12} className="text-rose-400" />}
                        </td>
                        <td className="py-1.5 text-[10px]">
                          {b.robot_id === latestRound.winner
                            ? <span className="text-emerald-400 font-semibold">SELECTED</span>
                            : <span className="text-gray-600">{b.reason || (latestRound.winner ? "Outbid" : "Pending")}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-xs text-gray-500">
                Place a delivery to watch the fleet advertise and score bids independently.
              </div>
            )}
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Network size={16} className="text-cyan-400" />
              <SectionTitle>Decisions</SectionTitle>
              <label className="field-label">Filter decisions
                <input className="input-field max-w-xs" placeholder="Filter robot, task or decision" value={query} onChange={e=>setQuery(e.target.value)} />
              </label>
              <span className="ml-auto text-[10px] text-gray-500">{decisionEvents.length} decisions</span>
            </div>
            <div className="max-h-[440px] overflow-y-auto space-y-1 font-mono text-[10px] bg-black/30 p-3 rounded border border-steel/30">
              {[...decisionEvents].reverse().map((e, i) => (
                <div key={`${e.timestamp}-${i}`} className="leading-relaxed">
                  <span className="text-gray-600">[{e.timestamp ? new Date(e.timestamp).toLocaleTimeString() : "--:--:--"}]</span>{" "}
                  <span className={COLOR[e.event_type] || "text-gray-400"}>{e.event_type}</span>{" "}
                  {e.robot_id && <span className="text-cyan-300">{e.robot_id}</span>}{" "}
                  <span className="text-gray-400">{e.description}</span>
                </div>
              ))}
              {decisionEvents.length === 0 && (
                <div className="text-gray-500">{query.trim() ? "No matching decisions." : "No coordination decisions yet. Start the simulation or place a delivery."}</div>
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel className="p-5">
            <SectionTitle>Agent State</SectionTitle>
            <div className="space-y-1.5 mt-2">
              {robots.map((r) => (
                <div key={r.robot_id} className="flex items-center gap-2 text-[11px] rounded bg-black/30 border border-steel/30 px-2 py-1.5">
                  <Bot size={12} className="text-cyan-400 shrink-0" />
                  <span className="text-gray-200 font-mono">{r.robot_id}</span>
                  <span className="text-gray-500 truncate">{r.state}</span>
                  <span className="ml-auto font-mono text-cyan-300">{r.current_task_id || "Unassigned"}</span>
                </div>
              ))}
              {robots.length === 0 && <div className="text-xs text-gray-500">Waiting for fleet telemetry…</div>}
            </div>
          </Panel>

          <Panel className="p-5">
            <SectionTitle>Coordination Mechanisms</SectionTitle>
            <div className="space-y-3 mt-2">
              {MECHANISMS.map((m) => {
                const Icon = m.icon
                return (
                  <div key={m.title} className="p-3 rounded bg-black/30 border border-steel/30">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon size={16} className="text-cyan-400" />
                      <span className="font-semibold text-xs text-gray-200">{m.title}</span>
                    </div>
                    <p className="text-[10px] text-gray-400 leading-snug">{m.text}</p>
                  </div>
                )
              })}
            </div>
          </Panel>
        </div>
      </div>
      <div className="text-[9px] text-gray-600 mt-4 font-mono">Counts cover the latest {events.length} simulation events.</div>
    </div>
  )
}

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <Panel className="p-3">
      <div className="text-[9px] uppercase tracking-wider text-gray-500">{label}</div>
      <div className={`text-xl font-bold font-mono ${accent}`}>{value}</div>
    </Panel>
  )
}
