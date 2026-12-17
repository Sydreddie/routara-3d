# Functionality matrix

Verified means the stated check was observed. Unlisted combinations remain unverified.

Page | Feature | Expected behavior | Previous issue | Implemented fix | Verification result
---|---|---|---|---|---
Shell | Navigation | Reclaim space and restore | Desktop override | Hide rail and expose menu | Verified collapse to zero links and restore
Shell | Speed | Send rate to server | Local highlight only | POST speed and read snapshot | Verified 0.5×, 2×, 4× and initial 1×
Shell | Connectivity | Mark stale state | Fixed online footer and auto-start | Connection banner, no implicit restart | Verified outage and reconnect
Overview | Status and map | Current fleet, work and events | Static metrics | Shared telemetry and 3D floor with SVG toggle | Verified both views, live robot counts and theme persistence
Overview | New delivery | Open modal | No shortcut | Query-driven link | Verified through completion
Warehouse | Picking | Map and form agree | Wrong view label and stale stock | Context hints and snapshot availability | Verified rack, destination, reset and stock
Warehouse | Validation | Reject invalid data | Past deadline accepted | Date check, stock and quantity errors | Verified past date and excess stock
Warehouse | Camera | Fit and track | Fixed framing and competing transforms | Single rig, projection and input handling | See CAMERA_FIXES.md
Warehouse | Paths and labels | Hide layers | Selected route persisted | Gated SVG and 3D layers | Buttons and saved preferences verified
Fleet | Search and sort | Find an AMR | Cards only | Sortable register and monitoring tab | Filter returned one of five, battery sort exercised
Fleet | Inspector | Inspect and locate | Forced reselection | Toggle selection and open warehouse | Verified AMR-03 to map and follow
Delivery | Creation | Submit one order | Silent quantity clamping | Input checks, Escape and live task tracking | Verified shortcut, Escape and submission
Delivery | Tracking | Show cancellation | Ignored empty task list | Read shared tasks | Verified cross-page cancellation and clear
Tasks | Ordering | Show priority | Reverse order only | Priority or recency and status controls | Three requests sorted 5, 3, 2 by priority and 3, 5, 2 by recency
Tasks | Cancel | Release work | Stale local list | Shared register | Verified TASK-E2B434A4
Coordination | Bids | Explain actual winner | Repeated keys, reversed costs | Latest bid set, ascending cost and correct fields | Matched AMR-03 to Fleet
Coordination | Filter | Narrow decision feed | No search | Multi-field query | Verified two matching decisions
Communication | Modes | Reflect real modeled link | Heartbeat reset | Retain mode and count drops | All four buttons and backend tests passed
Communication | Events | Inspect by node or text | Unfiltered mixed event list | Linked node filters, separate receipts | Verified text search and node filter toggle via Enter and Space
Failure Lab | Robot | Reassign and restore | Missing action and retained task | Real controls and cleanup | Verified handoff and completion
Failure Lab | Controller | Fail over when centralized | Handlers inaccessible | Mode-aware controls | Verified crash and backup button sequence
Failure Lab | Timing | Avoid false success | Placeholder zero values | Measured run metrics | Verified incident values, simultaneous incidents not isolated
Scenarios | Lifecycle | Pause, resume, stop and reset | Header and scenario could diverge | Explicit lifecycle buttons | Browser tested one preset, API tested all 16
Analytics | Charts | Accurate units and states | Counts labelled throughput, kWh unmeasured | Count axis, travel drain and status split | All four tooltips checked, time and task axes checked, pending series rendered
Analytics | Exports | Download real data | Existing endpoints | Preserved | Downloaded CSV and JSON both showed one completed delivery
Logs | Filtering | Bounded newest-first data | Single stale load | Polling, severity, query, pause and expansion | Verified 200 rows, 193 info, pause and detail
Logs | Export and copy | Use selected data | No controls | JSON and clipboard actions | Verified clipboard contents, filtered event type and exported row count
Settings | Display | Persist preferences | Inactive buttons | Real path and label toggles, reset | Verified reload, light theme and reset
Demo | Walkthrough | No shared state | No isolated demo | Separate engine and database | Verified unattended completion and interactive pause, resume and exit
