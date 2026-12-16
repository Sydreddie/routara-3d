import { NavLink, useLocation } from "react-router-dom"
import { useSimStore } from "@/store/simulation"
import { Menu, X, ChevronRight } from "lucide-react"

type Page = { id: string; label: string; icon: React.ElementType; path: string }

export default function Sidebar({ pages, active }: { pages: Page[]; active: string }) {
  const sidebarOpen = useSimStore(s => s.sidebarOpen)
  const setSidebarOpen = useSimStore(s => s.setSidebarOpen)
  if (!sidebarOpen) return null

  return (
    <>
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 border-r border-steel/40 transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } md:relative md:translate-x-0 md:w-[224px] shrink-0 md:shadow-none md:border-r md:border-steel/40`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 h-14 px-5 border-b border-steel/40 bg-graphite/60">
            <svg width="30" height="32" viewBox="0 0 30 32" fill="none" aria-hidden="true">
              <path d="M4 29V5h13a7 7 0 0 1 0 14h-6l8-8M16 19l10 10" stroke="#22b8cf" strokeWidth="4" strokeLinejoin="round"/>
              <circle cx="4" cy="28" r="3" fill="currentColor"/>
            </svg>
            <div>
              <div className="font-bold text-sm tracking-tight text-white">ROUTARA 3D</div>
              <div className="text-[10px] text-cyan-400/70 tracking-wider uppercase">SIH26123</div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            <div className="mx-3 mb-2 mt-2 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Operations</div>
            {pages.map((p) => {
              const isActive = active === p.path || (p.path !== "/" && active.startsWith(p.path))
              return (
                <NavLink
                  key={p.id}
                  to={p.path} onClick={() => { if (window.innerWidth < 768) setSidebarOpen(false) }}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-2 py-2 rounded-lg text-[13px] transition-all ${
                      isActive
                        ? "bg-[#233035] text-cyan-300 border-l-2 border-cyan-500"
                        : "text-gray-400 hover:bg-steel/30 hover:text-white"
                    }`
                  }
                >
                  <p.icon size={18} />
                  <span className="font-medium">{p.label}</span>
                </NavLink>
              )
            })}
          </div>

          <div className="p-4 border-t border-steel/40 space-y-2">
            <button
              onClick={() => setSidebarOpen(false)}
              className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-[13px] text-gray-400 hover:bg-steel/30 hover:text-white transition-colors"
            >
              <X size={18} /> Collapse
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
