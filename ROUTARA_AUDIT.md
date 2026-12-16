# ROUTARA 3D · SIH26123 · Engineering audit

The working baseline is [the public ROUTARA source](https://github.com/sivapamarthi888-png/routara-3d/tree/5ea14bc) at 5ea14bc. It matches the project ID, route list and observed interface of [the live site](https://routara-3d-delta.vercel.app/). The final integration base is [Sydreddie/routara-3d](https://github.com/Sydreddie/routara-3d) at 91cb605, preserving its additional CORS entry for the live domain. A deployment SHA was unavailable. The local fleetx prototype lacks these routes and was left untouched.

## Data and control flow

React Router mounts page modules in a shared Vite shell. The FastAPI lifespan creates one SimulationEngine. Its worker updates RobotAgent instances, A* paths and time-indexed reservations. The allocator minimizes feasible cost using robot ID to break ties. Active tasks, assignments, routes and run metrics live in process memory. SQLite holds inventory, robot registry, persisted events and experiment records. A server restart is not full simulation recovery.

The WebSocket manager sends simulation_state on connection and during ticks. Zustand projects that snapshot into the two maps, inspectors and task pages. REST handles commands, log history, analytics, scenarios and fallback snapshots. Settings persist locally. The SVG map and React Three Fiber scene share a 45 × 30 grid with two world units per cell. Vercel and Render settings, REST paths, socket envelope and database schema remain in place.

## Baseline findings by page

1. Overview fetched an initial statistics snapshot, ignored two list results, always claimed API and socket health, and showed an unconditional upward trend. No warehouse preview.
2. Warehouse used hardcoded framing and a competing follow loop. Speed and fullscreen only changed client state. The inspector said 2D while viewing 3D. Marker collisions hid destinations. Pickup availability came from two snapshots.
3. Fleet used stale REST totals, had no searchable table and immediately reselected a robot after Close.
4. Delivery silently clamped bad quantities. Its local register retained rows after a reset. The confirmation described the wrong map.
5. Tasks duplicated the register and ignored empty updates. Order lacked priority context.
6. Coordination described the highest score as the winner although the allocator minimizes cost. Re-bids produced duplicate React keys. Energy read the wrong field.
7. Communication mixed broadcasts with recipient counts. Dropped messages still incremented receipts. Heartbeat reset degraded links. An unmeasured connection could look healthy.
8. Failure Lab displayed an unpopulated experiment object, inaccessible failure handlers and a static mesh. Failed robots could retain released assignments. Detection timestamps carried across incidents.
9. Scenarios lacked accessible pause, resume and stop actions. Header controls and scenario status could disagree.
10. Analytics labelled cumulative counts as throughput, reported an unmaintained counter as kWh and conflated cancellations with failures.
11. Logs fetched once, reversed descending rows, silently swallowed errors and searched too few fields.
12. Settings exposed two fixed Enabled buttons and three inactive shortcuts. Connection URLs could include sensitive query data.

## Cross-page evidence

Desktop collapse left a 256 px rail. A local 4× selection left server speed at 1. The initial app could issue a start command when connecting to a stopped backend. No production command was deliberately invoked. The final app requires an explicit start or delivery action. The existing API smoke script reported success while an active order had lost its owner after a mode switch. An initial pickup changed SQLite but left the live snapshot unchanged. The original pytest fixture targeted the application database. All mutation tests used an isolated clone.

See FUNCTIONALITY_MATRIX.md for verification and TEST_REPORT.md for open checks.
