# ROUTARA 3D · Local changes from 5ea14bc

- Replaced the glowing letter tile with an original SVG route mark. Reduced sidebar width, removed false online text, restored desktop collapse and added connection and run status.
- Built a live overview map, fleet register, open work summary and delivery shortcut. Preserved the detailed monitoring view.
- Added camera fitting, smooth follow, interruption, marker suppression, less obstructed lighting, map preferences and in-app full screen. Added keyboard selection to SVG robots.
- Repaired speed commands, task clearing, inventory snapshots, explicit SKU handling, pickup retries, reassignment cleanup, mode changes and receipt accounting. Added status broadcasts for commands during pause or stop.
- Added task sorting and filtering, decision filtering and correct cost ranking, node event selection, working failure controls, scenario lifecycle controls, bounded live logs and persistent display controls. Updated measurement labels and empty states.
- Isolated pytest storage. Added projection tests, scenario/API tests and an independent temporary-database terminal demo. No schema migration, credential changes or dependency upgrades. The Vercel ignore command skips commits carrying the ROUTARA checkpoint marker. The Render skip phrase applies to this checkpoint only.
- MODIFIED_FILES.md gives the complete repository-relative list. Existing deployment files and the routing, scheduling and pathfinding stack are retained.
