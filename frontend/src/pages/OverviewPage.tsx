import { lazy, Suspense, useState } from "react"
import { ArrowUpRight, Plus, RotateCcw, Box, Map, SlidersHorizontal } from "lucide-react"
import { sendCamera } from "@/warehouse/camera"
import { Link } from "react-router-dom"
import { useSimStore } from "@/store/simulation"
import { Panel, SectionTitle } from "@/components/ui"
import Warehouse2D from "@/warehouse/Warehouse2D"
import { robotColor } from "@/lib/robotVisuals"

const WarehouseScene = lazy(() => import("@/warehouse/WarehouseScene"))

export default function OverviewPage() {
  const [spatial, setSpatial] = useState(true)
  const { sim, robots, tasks, selectedRobot, setSelectedRobot } = useSimStore()
  const open = tasks.filter(t => !["COMPLETED","CANCELLED","FAILED"].includes(t.status))
  const unavailable = robots.filter(r => ["FAILED","OFFLINE"].includes(r.state) || r.communication_status === "offline")
  const events = [...(sim?.recent_events || [])].reverse().slice(0,8)
  const stats = [
    ["Fleet", robots.length, robots.filter(r=>r.state==="IDLE").length, "idle"],
    ["Assigned robots", robots.filter(r=>r.current_task_id).length, unavailable.length, "unavailable"],
    ["Open tasks", open.length, open.filter(t=>t.status==="PENDING").length, "pending"],
    ["Completed", tasks.filter(t=>t.status==="COMPLETED").length, tasks.length, "total tasks"],
    ["Mean charge", robots.length ? (robots.reduce((n,r)=>n+r.battery,0)/robots.length).toFixed(1)+"%" : "N/A"]
  ]
  return <div className="overview h-full overflow-auto p-5 space-y-4">
    <div className="flex items-center gap-3 flex-wrap">
      <h1 className="mr-auto">Operations overview</h1>
      <Link className="btn-ghost gap-2" to="/scenario"><SlidersHorizontal size={15} />Scenarios</Link>
      <Link className="btn-primary gap-2" to="/delivery?new=1"><Plus size={17} />New delivery</Link>
    </div>
    <dl className="overview-stats">
      {stats.map(([name,value,count,label])=><div key={name}>
        <dt>{name}</dt>
        <dd>{sim ? value : "Waiting"}{sim && label && <small>{count} {label}</small>}</dd>
      </div>)}
    </dl>
    <div className="grid lg:grid-cols-[minmax(0,1fr)_304px] xl:grid-cols-[minmax(0,1fr)_332px] gap-4">
      <Panel className="overflow-hidden flex flex-col">
        <div className="flex flex-wrap gap-3 px-4 py-3 items-center text-sm">
          <h2 className="section-heading mr-auto">Warehouse floor</h2>
          <div className="view-switch flex gap-1">
            <button aria-pressed={!spatial} onClick={()=>setSpatial(false)}><Map size={14}/>2D</button>
            <button aria-pressed={spatial} onClick={()=>setSpatial(true)}><Box size={14}/>3D</button>
          </div>
          <Link to="/warehouse" className="inline-flex items-center gap-1 text-cyan-400">Open warehouse <ArrowUpRight size={15}/></Link>
        </div>
        <div className="relative h-[clamp(360px,49vh,720px)] grow overflow-hidden">
          {spatial ? <Suspense fallback={<Warehouse2D compact />}>
            <WarehouseScene />
            <button aria-label="Reset floor camera" title="Reset floor camera" className="floor-reset" onClick={()=>sendCamera("reset")}><RotateCcw size={16}/></button>
          </Suspense> : <Warehouse2D compact />}
        </div>
      </Panel>
      <Panel className="p-4">
        <div className="flex justify-between"><SectionTitle>Robot availability</SectionTitle><Link className="text-sm text-cyan-400" to="/fleet">Inspect →</Link></div>
        {robots.map(r=><button key={r.robot_id} onClick={()=>setSelectedRobot(selectedRobot===r.robot_id ? null : r.robot_id)}
          aria-pressed={selectedRobot===r.robot_id} className="fleet-row">
          <span className="inline-flex gap-2 items-center font-mono"><i style={{background:robotColor(r)}}/>{r.robot_id}</span>
          <span className="capitalize text-gray-400">{r.communication_status==="offline" ? "Offline" : r.state.toLowerCase().replace(/_/g," ")}</span>
          <span className="charge"><meter min={0} max={100} low={20} optimum={100} value={r.battery} aria-label="Battery"/>{r.battery.toFixed(0)}%</span>
        </button>)}
        <div className="mt-5"><SectionTitle>Open deliveries</SectionTitle></div>
        {open.length===0 && <p className="overview-empty">{sim ? <>No deliveries in progress. <Link to="/delivery?new=1" className="underline">Create a request</Link></> : "Connecting to the warehouse…"}</p>}
        <div className="max-h-44 overflow-auto">{open.map(t=><Link key={t.task_id} className="block py-2 text-sm" to="/tasks">{t.cargo_name} × {t.quantity}<div className="font-mono text-xs text-gray-400">{t.assigned_robot_id || "Unassigned"} · {t.status}</div></Link>)}</div>
        {unavailable.map(r=><Link to="/failure-lab" key={r.robot_id} className="text-amber-400 block mt-3 text-sm">{r.robot_id} unavailable →</Link>)}
      </Panel>
    </div>
    <Panel className="p-4"><div className="flex justify-between"><SectionTitle>Recent events</SectionTitle><Link className="text-xs text-cyan-400" to="/logs">System logs →</Link></div>
      {!events.length && <p className="text-gray-400 text-sm">No events in the current feed.</p>}
      {events.map((e,i)=><div key={i} className="text-[13px] py-2 flex gap-4 border-t border-steel/30"><time className="font-mono text-gray-400 whitespace-nowrap">{new Date(e.timestamp).toLocaleTimeString()}</time>{e.description}</div>)}
    </Panel>
  </div>
}
