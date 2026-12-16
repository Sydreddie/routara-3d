import { Link } from "react-router-dom"
import { useSimStore } from "@/store/simulation"
import { Panel, SectionTitle } from "@/components/ui"
import Warehouse2D from "@/warehouse/Warehouse2D"
import { robotColor } from "@/lib/robotVisuals"

export default function OverviewPage() {
  const { sim, robots, tasks, selectedRobot, setSelectedRobot } = useSimStore()
  const open = tasks.filter(t => !["COMPLETED","CANCELLED","FAILED"].includes(t.status))
  const unavailable = robots.filter(r => ["FAILED","OFFLINE"].includes(r.state) || r.communication_status === "offline")
  const events = [...(sim?.recent_events || [])].reverse().slice(0,8)
  const stats = [
    ["Fleet", robots.length], ["Idle", robots.filter(r=>r.state==="IDLE").length],
    ["Assigned robots", robots.filter(r=>r.current_task_id).length],
    ["Unavailable",unavailable.length], ["Open tasks",open.length],
    ["Pending", open.filter(t=>t.status==="PENDING").length],
    ["Completed",tasks.filter(t=>t.status==="COMPLETED").length],
    ["Mean charge",robots.length ? (robots.reduce((n,r)=>n+r.battery,0)/robots.length).toFixed(1)+"%" : "—"]
  ]
  return <div className="h-full overflow-auto p-5 space-y-4">
    <div className="flex items-center gap-3 flex-wrap">
      <h1 className="mr-auto">Overview</h1>
      <Link className="btn-ghost" to="/scenario">Scenarios</Link>
      <Link className="btn-primary" to="/delivery?new=1">New delivery</Link>
    </div>
    <dl className="grid grid-cols-4 xl:grid-cols-8 bg-graphite-light border border-steel/40 rounded py-3">
      {stats.map(([name,value])=><div key={name} className="px-4 border-r border-steel/40">
        <dt className="text-xs text-gray-400">{name}</dt>
        <dd className="text-xl font-semibold">{sim ? value : "—"}</dd>
      </div>)}
    </dl>
    <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
      <div className="space-y-2">
        <div className="flex justify-between items-center text-sm"><strong>Warehouse floor</strong>
          <Link to="/warehouse" className="text-cyan-400">Open warehouse →</Link></div>
        <div className="h-[clamp(340px,54vh,730px)]"><Warehouse2D compact /></div>
      </div>
      <Panel className="p-4">
        <div className="flex justify-between"><SectionTitle>Robot availability</SectionTitle><Link className="text-xs text-cyan-400" to="/fleet">Inspect →</Link></div>
        {robots.map(r=><button key={r.robot_id} onClick={()=>setSelectedRobot(selectedRobot===r.robot_id ? null : r.robot_id)}
          aria-pressed={selectedRobot===r.robot_id}
          className="w-full grid grid-cols-[64px_1fr_42px] items-center text-left text-xs border-b border-steel/40 py-3 hover:bg-steel/30 aria-pressed:bg-steel/40">
          <span className="font-mono" style={{color:robotColor(r)}}>{r.robot_id}</span>
          <span>{r.communication_status==="offline" ? "Offline" : r.state.toLowerCase().replace(/_/g," ")}</span>
          <span className="text-right">{r.battery.toFixed(0)}%</span>
        </button>)}
        <div className="mt-5"><SectionTitle>Open deliveries</SectionTitle></div>
        {open.length===0 && <p className="text-sm text-gray-400">{sim ? "No deliveries in progress." : "Waiting for telemetry…"}</p>}
        <div className="max-h-44 overflow-auto">{open.map(t=><Link key={t.task_id} className="block py-2 text-sm" to="/tasks">{t.cargo_name} × {t.quantity}<div className="font-mono text-xs text-gray-400">{t.assigned_robot_id || "Unassigned"} · {t.status}</div></Link>)}</div>
        {unavailable.map(r=><Link to="/failure-lab" key={r.robot_id} className="text-amber-400 block mt-3 text-sm">{r.robot_id} unavailable →</Link>)}
      </Panel>
    </div>
    <Panel className="p-4"><div className="flex justify-between"><SectionTitle>Recent events</SectionTitle><Link className="text-xs text-cyan-400" to="/logs">System logs →</Link></div>
      {!events.length && <p className="text-gray-400 text-sm">No events in the current feed.</p>}
      {events.map((e,i)=><div key={i} className="text-xs py-2 flex gap-4 border-t border-steel/30"><time className="font-mono text-gray-400 whitespace-nowrap">{new Date(e.timestamp).toLocaleTimeString()}</time>{e.description}</div>)}
    </Panel>
  </div>
}
