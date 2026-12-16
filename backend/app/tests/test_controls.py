"""Control-plane integration against the ASGI application and a temporary DB."""
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.tests.test_simulation import fresh_db


@pytest.fixture
def client(fresh_db):
    with TestClient(app) as connection:
        yield connection


def test_paused_state_broadcast(client):
    with client.websocket_connect("/ws") as socket:
        assert socket.receive_json()["type"] == "simulation_state"
        assert client.post("/api/simulation/pause").is_success
        assert socket.receive_json()["payload"]["paused"]
        assert client.post("/api/simulation/speed", json={"speed": 4}).is_success
        assert socket.receive_json()["payload"]["speed"] == 4
        assert client.post("/api/simulation/resume").is_success
        assert not socket.receive_json()["payload"]["paused"]
    assert client.post("/api/simulation/speed", json={"speed": 0}).status_code == 422
    assert client.post("/api/delivery", json={"cargo_name":"Bad order","quantity":0}).status_code == 422


def test_scenario_controls(client):
    definitions = client.get("/api/scenarios").json()["definitions"]
    for key in definitions:
        path = f"/api/scenarios/{key}/"
        assert client.post(path+"start", json={}).is_success, key
        assert client.get("/api/scenarios").json()["scenario"]["id"] == key
        for action, status in [("pause","paused"), ("resume","running"), ("stop","stopped")]:
            assert client.post(path+action).is_success
            assert client.get("/api/scenarios").json()["scenario"]["status"] == status, key
        assert client.post(path+"reset").is_success
        assert not client.get("/api/simulation/state").json()["tasks"]
