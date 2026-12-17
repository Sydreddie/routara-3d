# Verification report · ROUTARA 3D

## Automated evidence

| Check | Observed result |
|---|---|
| Baseline | npm ci and build passed. Pytest 61 passed. No Vitest cases or frontend lint script existed. |
| Final build | npm run build completed TypeScript and Vite production bundling. Standalone tsc --noEmit produced no diagnostics. The lazy 3D chunk exceeds Vite's 500 kB warning threshold. |
| Camera | npm test -- --run passed 12 real projection cases. |
| Backend | python -m pytest -q passed 70 tests, including facility routing and recovery. Starlette emitted an AnyIO deprecation warning. |
| Scenario endpoints | The integration test iterates all 16 definitions, checking active ID, pause, resume, stop, reset and cleared tasks. This does not prove every scenario reaches its intended terminal state. |
| HTTP and WebSocket | Checked paused snapshots, resume, speed 4, invalid speed and invalid quantity. Both CSV and JSON analytics endpoints returned nonempty HTTP 200 responses. |
| API walkthrough | Ran app/tests/e2e_api_check.py against an isolated local backend. Inspected task records after it finished because the script prints success before checking delivery completion. |
| Static checks | git diff --check passed. No repository lint command. |

## Browser and workflow evidence

The facility run passed 14 of 15 browser checks. The first teardown count was 264 and subsequent counts stayed at 284. The revised check compares every teardown after two warm-up cycles against cycle two. The focused run passed five checks including 24 cycles at 264 listeners, 12 visible navigation names at 774 × 732, scenario presets, fleet controls and a 12-route layout scan in both themes. This checks browser listeners and JS heap only. It does not measure GPU memory.

The live tour used read-only navigation. All tests involving actions used localhost. Both screenshot sets use a 1440 × 900 desktop viewport with local simulation data, and the baseline uses the original frontend. Captures show different points in the run. The images are suitable for visual comparison, not deterministic pixel diffs.

- Normal order TASK-11641348 moved from pickup to delivery and completed on AMR-05. Both selectors showed stock falling from 23 to 22. Excess quantity 9999 and a past date were rejected in the map form.
- During TASK-0B595702, AMR-05 failed on approach, AMR-02 accepted version 2 and completed it. The lab reported 60.8 ms to detection and 10035.9 ms until restoration. These are simulation host elapsed times.
- The first mode switch left TASK-44B8D57A in transit with every agent idle. After the fix, TASK-96F76D0D retained AMR-03 and completed. A new automated test covers this path.
- Stopping the local server showed reconnecting status and the stale warning. Recovery replaced old tasks with the restarted engine snapshot. Restarting the server does not preserve in-memory work.
- Normal Decentralized was started, paused, resumed and stopped. TASK-E2B434A4 cancellation appeared in both registers. Reset removed it. The overview shortcut then created TASK-F22CF9E3. Coordination displayed AMR-03 at cost 0.0358, Fleet confirmed ownership and the task completed.
- Checked all routes at 1440 × 900 and measured outer horizontal overflow at 1366 × 768, 1536 × 864 and 1920 × 1080. None detected in those measurements. Inspected lower panels and repeated visual review after changes to Fleet, the warehouse inspector, lighting and label handling. Browser console duplicate keys during re-bidding led to reading the latest task bids.

## Limits

The browser tests cover Chrome on Windows with software WebGL. Physical GPU frame times, multi-hour memory behavior, other browser engines and a full assistive technology audit remain unverified. Automated API and projection checks do not replace those tests. The communication graph shows potential peers, not per-packet traces. The original simplified simulation still uses wall time for several dwell, retry and reporting intervals. A deadline is recorded, not guaranteed by the scheduler. An order with a free-form cargo description uses the existing inventory lookup. Use the warehouse product selector for exact SKU selection. The isolated demo is a terminal workflow. No hosted infrastructure test or publication was requested for the application.
