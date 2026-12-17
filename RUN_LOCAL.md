# Run ROUTARA 3D locally

Use Python 3.12, Node.js 24 and npm. From the checkout root in PowerShell run the following in separate terminals. A new checkout creates its own backend/data/routara.db. Existing databases are not included.

```powershell
Set-Location backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-test.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```

Open [the local app](http://127.0.0.1:5173/). Leave VITE_API_BASE and VITE_WS_URL unset for local tests. Start with the play control or create an order. A stopped engine stays stopped on reconnect. Use Warehouse to choose an exact product and destination. Follow a selected robot from the camera toolbar. The maximize control expands the map within the app. Escape exits it.

## Tests and demonstration

In backend run `.\.venv\Scripts\python.exe -m pytest -q`. In frontend run `npm.cmd test -- --run` and `npm.cmd run build`. The existing e2e_api_check.py writes orders and failures to localhost port 8000. Only run it against a disposable local instance.

In backend run `.\.venv\Scripts\python.exe demo.py`. This launches the real engine with a separate temporary SQLite database, independent of the running web app. It creates an order, reports bids and route length, fails the assigned robot, observes reassignment, restores the first robot and reports completion metrics. Enter p, r or q followed by Enter to pause, resume or exit.

## Local Chrome regression suite

Install the backend requirements in a virtual environment and run npm ci in frontend first. With Chrome installed and that Python environment active, run these commands from the repository root.

```powershell
Set-Location qa
npm.cmd ci
npm.cmd test
```

Set QA_PYTHON to the full Python executable path if the environment is not active. The suite starts Vite on 127.0.0.1 port 5174 and the API on port 8011 with a temporary SQLite database. Both ports must be free. Tests use a single worker and generate orders, failures and exports only against this local API. The log test uses the browser clipboard. Set QA_CYCLES to 24 for the extended scene teardown test. Set QA_SCREENSHOTS to an absolute directory to save the overview, warehouse and light theme captures. Chrome uses software WebGL in the test runner.
