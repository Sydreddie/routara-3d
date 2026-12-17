"""Disposable ASGI server for browser regression tests only."""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import uvicorn
from sqlalchemy import create_engine

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
from app import database
from app.main import app

if __name__ == '__main__':
    with TemporaryDirectory() as folder:
        database.engine = create_engine(f"sqlite:///{Path(folder) / 'qa.db'}",
                                        connect_args={"check_same_thread": False})
        database.SessionLocal.configure(bind=database.engine)
        try:
            port = int(sys.argv[1]) if len(sys.argv) > 1 else 8011
            uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
        finally:
            database.engine.dispose()
