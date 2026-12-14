"""Every error must come back as {code, message, field_errors, request_id}."""

import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from app.core.error_handlers import register_exception_handlers
from app.core.exceptions import ConflictError, NotFoundError
from app.core.middleware import register_middleware


class ItemIn(BaseModel):
    name: str = Field(min_length=3)
    quantity: int


router = APIRouter()


@router.get("/not-found")
def raise_not_found():
    raise NotFoundError("Ticket 5 not found")


@router.get("/conflict")
def raise_conflict():
    raise ConflictError(
        "Title already used", code="DUPLICATE_TITLE", field_errors={"title": "Taken"}
    )


@router.get("/crash")
def crash():
    raise RuntimeError("secret internal detail")


@router.post("/items")
def create_item(item: ItemIn):
    return item


@pytest.fixture
def error_client():
    app = FastAPI()
    register_middleware(app)
    register_exception_handlers(app)
    app.include_router(router)
    # raise_server_exceptions=False lets us see the 500 response instead of the exception
    return TestClient(app, raise_server_exceptions=False)


def test_app_error_shape(error_client):
    response = error_client.get("/not-found")

    assert response.status_code == 404
    body = response.json()
    assert body["code"] == "NOT_FOUND"
    assert body["message"] == "Ticket 5 not found"
    assert body["field_errors"] == {}
    assert body["request_id"]


def test_custom_code_and_field_errors(error_client):
    response = error_client.get("/conflict")

    assert response.status_code == 409
    assert response.json()["code"] == "DUPLICATE_TITLE"
    assert response.json()["field_errors"] == {"title": "Taken"}


def test_validation_error_maps_fields(error_client):
    response = error_client.post("/items", json={"name": "ab"})

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert set(body["field_errors"]) == {"name", "quantity"}


def test_unknown_route_uses_standard_shape(error_client):
    response = error_client.get("/does-not-exist")

    assert response.status_code == 404
    assert response.json()["code"] == "HTTP_404"


def test_unhandled_error_hides_details(error_client):
    response = error_client.get("/crash")

    assert response.status_code == 500
    body = response.json()
    assert body["code"] == "INTERNAL_ERROR"
    assert "secret" not in body["message"]
