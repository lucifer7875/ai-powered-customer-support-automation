"""Small helpers shared by the API tests."""

from fastapi.testclient import TestClient


def post_with_refresh(client: TestClient, path: str, refresh_token: str):
    """POST with exactly this refresh token (used to replay an old token)."""
    client.cookies.clear()
    return client.post(path, headers={"Cookie": f"refresh_token={refresh_token}"})
