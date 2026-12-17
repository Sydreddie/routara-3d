import { useSimStore } from "@/store/simulation"
import { Panel, SectionTitle, Divider, Btn } from "@/components/ui"
import { Bot, Truck, ShieldAlert, Palette, Monitor, Check } from "lucide-react"

export default function SettingsPage() {
  const { theme, setTheme, showPaths, showLabels, togglePaths, toggleLabels } = useSimStore()
  const apiBase = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000"
  const wsUrl = import.meta.env.VITE_WS_URL || "ws://127.0.0.1:8000/ws"

  return (
    <div className="h-full w-full overflow-y-auto p-6 max-w-4xl">
      <h1 className="text-2xl font-bold text-white mb-6">Settings</h1>
      <Panel className="p-5">
        <SectionTitle>Display and connections</SectionTitle>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Palette size={16} className="text-cyan-400" />
              <div>
                <div className="text-sm text-gray-200">Theme</div>
                <div className="text-xs text-gray-500">The warehouse floor stays dark in both themes.</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {(["dark", "light"] as const).map((t) => (
                <button
                  key={t}
                  aria-pressed={theme === t}
                  onClick={() => setTheme(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-colors flex items-center gap-1.5 ${
                    theme === t
                      ? "bg-cyan-500 text-graphite border-cyan-400"
                      : "bg-steel/30 text-gray-300 border-steel/40 hover:text-white"
                  }`}
                >
                  {theme === t && <Check size={12} />}
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-300">Simulation Backend</span>
            <span className="text-xs text-gray-400 font-mono break-all max-w-[55%] text-right">{new URL(apiBase, location.href).origin}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-300">WebSocket</span>
            <span className="text-xs text-gray-400 font-mono break-all max-w-[55%] text-right">{new URL(wsUrl, location.href).origin}</span>
          </div>
        </div>
        <Divider label="Warehouse display" />
        <div className="space-y-3 pt-4 text-sm">
          <label className="flex gap-3"><input type="checkbox" checked={showPaths} onChange={togglePaths}/>Navigation paths</label>
          <label className="flex gap-3"><input type="checkbox" checked={showLabels} onChange={toggleLabels}/>Robot labels</label>
          <button className="btn-ghost" onClick={()=>useSimStore.setState({theme:"dark",showPaths:true,showLabels:true})}>Reset display preferences</button>
        </div>
      </Panel>
      <p className="text-xs mt-4 text-gray-400">ROUTARA 3D · SIH26123 · Display preferences are saved in this browser.</p>
    </div>
  )
}
