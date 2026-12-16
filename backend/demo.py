"""Run a self-contained ROUTARA delivery and recovery demonstration."""
import queue
import sys
import threading
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from sqlalchemy import create_engine
from app import database
from app.services.simulation_engine import SimulationEngine


def run(engine):
    commands = queue.Queue()

    def read_input():
        for line in sys.stdin:
            commands.put(line.strip().lower())

    if sys.stdin.isatty():
        print("Enter p to pause, r to resume or q to exit.")
        threading.Thread(target=read_input, daemon=True).start()

    engine.start()
    engine.set_speed(4)
    task_id = engine._spawn_delivery(0, cargo="Recovery demonstration")
    if not task_id:
        raise RuntimeError("No delivery destination available")
    print("1. Order created", task_id, flush=True)
    failed = replacement = previous = None
    elapsed = 0
    while elapsed < 120:
        time.sleep(.1)
        if not commands.empty():
            action = commands.get()
            if action == "q":
                print("Exited before completion.")
                return
            if action == "p":
                engine.pause()
                print("Paused")
            if action == "r":
                engine.resume()
                print("Resumed")
        if engine.paused:
            continue
        elapsed += .1
        snapshot = engine.get_state()
        task = next(t for t in snapshot["tasks"] if t["task_id"] == task_id)
        owner = task.get("assigned_robot_id")
        status = task["status"]
        if status != previous:
            print(status, owner or "unassigned", flush=True)
            previous = status
        if not failed and owner and status == "MOVING_TO_PICKUP":
            robot = next(r for r in snapshot["robots"] if r["robot_id"] == owner)
            print("2. Assignment", owner, len(task.get("bids", [])), "bids,", len(robot["route"]), "waypoints")
            if not engine.inject_robot_failure(owner):
                raise RuntimeError("Injection rejected")
            failed = owner
            print("3. Failure injected", failed, flush=True)
        elif failed and owner and owner != failed and not replacement:
            replacement = owner
            print("4. Reassigned", replacement, flush=True)
            if not engine.recover_robot(failed):
                raise RuntimeError("Recovery rejected")
            restored = engine.agents[failed]
            print("5. Restored robot", failed, restored.state, restored.communication_status, flush=True)
        if status == "COMPLETED":
            if not replacement or owner != replacement or engine.agents[failed].health != "healthy":
                raise RuntimeError("Order ended without verified recovery")
            print("6. Delivery completed", task_id, snapshot["metrics"], flush=True)
            return
    raise TimeoutError("The delivery did not finish in the demonstration window")


if __name__ == "__main__":
    with TemporaryDirectory() as folder:
        database.engine = create_engine(f"sqlite:///{Path(folder) / 'demo.db'}",
                                        connect_args={"check_same_thread": False})
        database.SessionLocal.configure(bind=database.engine)
        engine = SimulationEngine()
        try:
            run(engine)
        finally:
            engine.stop()
            database.engine.dispose()
