import { useEffect, useState } from "react"
import { useSimStore } from "@/store/simulation"
import { getLogs } from "@/services/api"
import { Panel, SectionTitle, Divider, Badge } from "@/components/ui"
import { FileText, Search, AlertCircle, Activity } from "lucide-react"

const SEV_COLOR: Record<string, string> = {
  info: "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30",
  warning: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
  error: "bg-rose-600/20 text-rose-400 border border-rose-600/30",
  critical: "bg-rose-600 text-white",
}

export default function LogsPage() {
  const [logs, setLogs] = useState<any[]>([])
  const [filter, setFilter] = useState("")

  const [copyStatus, setCopyStatus] = useState("")
  async function copyDescription(description: string) {
    try {
      await navigator.clipboard.writeText(description)
      setCopyStatus("Description copied")
    } catch {
      setCopyStatus("Clipboard unavailable. Select the description and copy it manually.")
    }
  }

  const [severity, setSeverity] = useState("")
  const [paused, setPaused] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (paused) return
    let active = true
    let timer: number
    async function poll() {
      try {
        const rows = await getLogs(200)
        if (active) { setLogs(rows); setError("") }
      } catch {
        if (active) setError("Cannot refresh logs. Showing the last available entries.")
      } finally {
        if (active) { setLoading(false); timer = window.setTimeout(poll,4000) }
      }
    }
    poll()
    return () => {active = false; window.clearTimeout(timer)}
  }, [paused])
  const filtered = logs.filter(l => (!severity || severity === l.severity) &&
    [l.description,l.event_type,l.robot_id,l.task_id].join(" ").toLowerCase().includes(filter.toLowerCase().trim()))
  const download = () => {
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([JSON.stringify(filtered,null,2)],{type:"application/json"}))
    a.download = "routara-events.json"
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }

  return (
    <div className="h-full w-full overflow-y-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <FileText size={24} className="text-cyan-400" /> System Logs
          </h1>
          <p className="text-sm text-gray-400">Latest 200 events · newest first · refreshes every 4 seconds</p>
        </div>
      </div>

      <Panel className="p-5">
        <p role="status" className="text-xs text-gray-300">{copyStatus}</p>
        {error && <p role="alert" className="text-amber-400">{error}</p>}
        <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
          <label className="field-label">Severity
          <select className="input-field max-w-xs" aria-label="Severity" value={severity} onChange={e=>setSeverity(e.target.value)}>
            <option value="">All severities</option>
            {Array.from(new Set([severity,...logs.map(l=>l.severity)])).filter(Boolean).map(v=><option key={v}>{v}</option>)}
          </select>
          </label>
          <label className="field-label">Search log
            <input className="input-field w-full max-w-md" placeholder="Search events..." value={filter} onChange={(e) => setFilter(e.target.value)} />
          </label>
          <button className="btn-ghost" onClick={()=>setPaused(!paused)}>{paused ? "Resume updates" : "Pause updates"}</button>
          <button className="btn-ghost" disabled={!filtered.length} onClick={download}>Export JSON</button>
          {filtered.length} matches
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-steel/40">
                <th className="pb-2 text-xs text-gray-500 uppercase w-24">Timestamp</th>
                <th className="pb-2 text-xs text-gray-500 uppercase w-20">Type</th>
                <th className="pb-2 text-xs text-gray-500 uppercase w-16">Robot</th>
                <th className="pb-2 text-xs text-gray-500 uppercase w-16">Task</th>
                <th className="pb-2 text-xs text-gray-500 uppercase">Severity</th>
                <th className="pb-2 text-xs text-gray-500 uppercase">Description</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-b border-steel/10 hover:bg-black/10 transition-colors">
                  <td className="py-2 text-xs font-mono text-gray-400">{new Date(/(Z|[+-]\d\d:\d\d)$/.test(l.timestamp) ? l.timestamp : l.timestamp+"Z").toLocaleTimeString()}</td>
                  <td className="py-2 text-xs text-gray-300 font-mono">{l.event_type}</td>
                  <td className="py-2 text-xs text-gray-300 font-mono">{l.robot_id || "System"}</td>
                  <td className="py-2 text-xs text-gray-300 font-mono">{l.task_id || "None"}</td>
                  <td className="py-2"><Badge className={SEV_COLOR[l.severity] || "bg-gray-500/20 text-gray-400"}>{l.severity}</Badge></td>
                  <td className="py-2 text-xs text-gray-300"><details><summary className="cursor-pointer">{l.description}</summary>
                    <div className="font-mono my-2">{l.timestamp} · #{l.id}</div>
                    <button className="btn-ghost" onClick={()=>copyDescription(l.description)}>Copy description</button>
                  </details></td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-gray-500 text-xs">{loading ? "Loading events…" : "No matching events."}</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}
