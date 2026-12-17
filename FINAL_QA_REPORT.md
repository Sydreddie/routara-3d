# ROUTARA 3D final QA

Local redesign-dev working tree, Chrome on Windows, software WebGL and temporary SQLite. The Playwright server uses ports 5174 and 8011. No production changes. PASS applies to the actions listed, with detailed assertions in qa/warehouse.spec.cjs and qa/workspace.spec.cjs.

## Controls and workflows

| Page | Result | Exercised |
| --- | --- | --- |
| Shared navigation | PASS | All 12 routes with keyboard and clicks, collapse and reopen, active label, mobile notification filters All, Critical, Warning, Success, Info, close, Escape and clear. |
| Simulation toolbar | PASS | Centralized and decentralized selection, 0.5x, 1x, 2x, 4x, pause, resume, decentralized restart and full screen exit. |
| Overview | PASS | 2D and 3D toggles, floor reset, open warehouse, tablet labels, theme persistence. |
| Warehouse 2D | PASS | Inspect and deselect robot, all 12 pickup and 5 destination markers by keyboard, inventory, quantity, priority, location dropdowns, destination button, reset, confirm, stop tracking, Fleet and Failure Lab shortcuts. |
| Warehouse 3D | PASS | All 17 markers, hide/show markers, hide routes and labels, clear selection, follow and exit, top and isometric modes, orbit and stop, rotation both ways, tilt up/down, zoom in/out, reset, drag, wheel, pointer cancellation, full screen, context loss and scene reload. |
| Fleet Management | PASS | Refresh, battery sort, robot search, robot detail, close, monitoring tab, focus on map and selection transfer. |
| Delivery Requests | PASS | New delivery, priority, confirmation and order tracking, modal keyboard loop, Escape, close, cancel, refresh, search, clear, status and cancellation. |
| Task Management | PASS | Queue ordering, refresh, search, clear, cancellation and cancelled filter. Confirmed no stock loss on pre-pickup cancellation. |
| AI Coordination | PASS | Decision search and empty result. Separate engine checks covered bid eligibility and assignment. |
| Communication Network | PASS | Node selection and deselection, event search, offline, delayed, lossy and online commands. |
| Failure Resilience Lab | PASS | Fail primary, activate backup, select AMR-02, inject failure and restore. Engine tests checked interrupted work, missing robot, low battery, charging and failover. |
| Scenario Simulator | PASS | Four visible preset runs, pause, resume, stop, reset and comparison. Backend tests exercised scenario definitions. |
| Analytics | PASS | Four live chart tooltips, CSV and JSON download contents and completed count after a real delivery. |
| System Logs | PASS | Search, expand, copy and clipboard comparison, pause/resume updates and filtered JSON export. |
| Settings | PASS | Dark and light, paths and labels, reset preferences and reload. |

## Failures and fixes

- Deadlock watchdog, FAIL then PASS. Two stalled agents were cleared by idle handling before detection. The watchdog now runs before motion updates. The regression checks one persisted recovery event, agents leaving waiting/rerouting, and persisted inventory against engine stock. The watchdog uses a time threshold, not a proof of arbitrary cycle resolution.
- Warehouse retry and interrupted order, PASS. A denied location read recovered all markers on retry. An aborted write was not replayed and validation failure left the socket live. A double click produced one order, one completion and one stock deduction.
- A strict test locator initially matched both table and modal Cancel buttons. The test now targets only the modal.

## Technical evidence and limitations

- Backend pytest passed 71 cases including A* reachability, obstacles, head-on reservations, multi-agent avoidance, assignment, failure, charging, database and scenario tests. One warning. Vitest passed 12 projection cases. TypeScript and Vite production build passed with the existing large scene chunk warning.
- Both themes passed the route scan at 390, 768, 1024, 1366, 1440, 1536 and 1920 px widths. The scan checked outer overflow, headings, selected accessibility rules, page errors, console errors and HTTP error responses. Expected failures were induced separately.
- Four scene teardowns recorded 264 listeners each and 19–20 MiB JS heap. This does not establish GPU stability or long-session behavior.
- SQLite checks cover inventory and recovery events. Active simulation state is in memory. Restart persistence, hard server outage during a write, physical devices, other browser engines, pixel-accurate trajectories and every control permutation after every navigation remain unverified.
- No dedicated scenario authoring, analytics filter, slider or pagination controls were found on the tested routes. Tests used existing presets. Direct 3D mesh picking, every sort and severity value, repeated clicks on every control, and per-page variants of shared cameras were not individually certified.

## Additional verification

- Playwright full run passed 21 of 21 in 1.6 minutes. The live WebSocket was closed deliberately and reconnected. The simulation started, survived a page reload and exposed pause. Overview robot selection toggled twice. Inspect, System logs and Scenarios opened the expected routes. Analytics Refresh returned HTTP success.
- Delivery Requests zone loading, FIXED and PASS. Previously a failed location request silently left confirmation disabled. The modal now shows a loading state and Retry destinations. A denied request recovered against the real endpoint. The Overview New delivery shortcut, cargo type, destination, whitespace-only name, zero and fractional quantity, negative weight and cancellation were exercised. Four validation alerts appeared and the task count stayed unchanged.
- Review covered the browser suite server output and test failures. Dedicated production logs were outside scope. Reproduce with the commands in RUN_LOCAL.md using an isolated database.
- Additional handoff test PASS in a separate run after correcting the test locator for the scenario selectors. Product and pickup synchronized in both directions, destination changed and Refresh was exercised. A past deadline and excessive quantity created no tasks. After dispatch, the test failed the assigned robot via the API, observed a different owner, restored the original robot and reloaded at 4x. The replacement completed the task. Task Management showed COMPLETED and System Logs contained TASK_REDISTRIBUTED. Severity selection updated. Combined coverage is 22 distinct browser tests.
