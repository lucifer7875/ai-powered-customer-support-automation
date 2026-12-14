from unittest.mock import patch


def test_health_ok(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "db": "ok"}
    assert response.headers["X-Request-ID"]


def test_health_returns_503_when_database_is_down(client):
    with patch("app.api.routes.health.is_database_up", return_value=False):
        response = client.get("/health")

    assert response.status_code == 503
    assert response.json() == {"status": "error", "db": "error"}


def test_request_id_from_caller_is_kept(client):
    response = client.get("/health", headers={"X-Request-ID": "abc123"})

    assert response.headers["X-Request-ID"] == "abc123"
