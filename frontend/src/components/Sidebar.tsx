import { NavLink } from "react-router-dom"
import { useSimStore } from "@/store/simulation"
import { PanelLeftClose } from "lucide-react"

type Page = { id: string; label: string; icon: React.ElementType; path: string }

export default function Sidebar({ pages }: { pages: Page[]; active: string }) {
  const sidebarOpen = useSimStore(s => s.sidebarOpen)
  const setSidebarOpen = useSimStore(s => s.setSidebarOpen)
  if (!sidebarOpen) return null

  return (
    <>
      <aside
        className={`app-nav fixed inset-y-0 left-0 z-30 w-64 border-r border-steel/40 transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } md:relative md:translate-x-0 md:w-[232px] shrink-0 md:shadow-none md:border-r md:border-steel/40`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-2 h-16 shrink-0 px-4 whitespace-nowrap border-b border-steel/40">
            <svg width="30" height="32" viewBox="0 0 30 32" fill="none" aria-hidden="true">
              <path d="M4 29V5h13a7 7 0 0 1 0 14h-6l8-8M16 19l10 10" stroke="var(--signal)" strokeWidth="4" strokeLinejoin="round"/>
              <circle cx="4" cy="28" r="3" fill="currentColor"/>
            </svg>
            <div>
              <div className="font-bold text-lg tracking-wider text-white">ROUTARA <span className="brand-detail">3D</span></div>
              <div className="text-[10px] text-gray-400 tracking-[.18em] uppercase">SIH26123</div>
            </div>
          </div>

          <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-3 pb-4">
            {[
              { name: "Operations", ids: ["overview", "warehouse", "fleet", "delivery", "tasks"] },
              { name: "Simulation", ids: ["coordination", "communication", "failure-lab", "scenario"] },
              { name: "System", ids: ["analytics", "logs", "settings"] },
            ].map(group => (
              <div key={group.name}>
                <div className="nav-heading">{group.name}</div>
                {pages.filter(p => group.ids.includes(p.id)).map(p => (
                  <NavLink key={p.id} to={p.path} title={p.id === "warehouse" ? "Live warehouse" : p.label}
                    onClick={() => { if (window.innerWidth < 768) setSidebarOpen(false) }}
                    className="nav-item">
                    <p.icon size={17} strokeWidth={1.7} />
                    <span>{p.id === "warehouse" ? "Live warehouse" : p.label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className="p-4 border-t border-steel/40 space-y-2">
            <button
              title="Collapse sidebar" onClick={() => setSidebarOpen(false)}
              className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-[13px] text-gray-400 hover:bg-steel/30 hover:text-white transition-colors"
            >
              <PanelLeftClose size={17} /> <span>Collapse sidebar</span>
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </>
  )
}
