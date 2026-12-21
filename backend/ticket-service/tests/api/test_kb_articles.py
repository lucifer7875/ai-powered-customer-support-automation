"""KB article CRUD (BE-012) with a fake embedder: re-embed rules, duplicates, embedding errors."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.exceptions import EmbeddingError
from app.models import KbArticle
from app.models.kb_article import EMBEDDING_DIM
from app.services import kb_service

URL = "/api/kb/articles"
ARTICLE = {
    "title": "Changing your plan",
    "content": "Open Billing, choose a new plan and confirm the change.",
    "category": "BILLING",
}


class FakeEmbedder:
    def __init__(self) -> None:
        self.calls: list[list[str]] = []

    def __call__(self, texts: list[str]) -> list[list[float]]:
        self.calls.append(texts)
        return [[0.2] * EMBEDDING_DIM for _ in texts]


@pytest.fixture
def embed(monkeypatch: pytest.MonkeyPatch) -> FakeEmbedder:
    fake = FakeEmbedder()
    monkeypatch.setattr(kb_service, "embed_documents", fake)
    return fake


def create(client: TestClient, **changes: str) -> dict:
    response = client.post(URL, json={**ARTICLE, **changes})
    assert response.status_code == 201, response.text
    return response.json()


def test_create_embeds_title_and_content(
    client: TestClient, db: Session, embed: FakeEmbedder
) -> None:
    body = create(client)

    assert body["title"] == ARTICLE["title"]
    assert "embedding" not in body
    assert embed.calls == [[f"{ARTICLE['title']}\n\n{ARTICLE['content']}"]]
    article = db.get(KbArticle, body["id"])
    assert article is not None and len(article.embedding) == EMBEDDING_DIM


def test_list_and_get_never_return_the_embedding(client: TestClient, embed: FakeEmbedder) -> None:
    created = create(client)

    page = client.get(URL).json()
    one = client.get(f"{URL}/{created['id']}").json()

    assert page["total"] == 1
    assert "embedding" not in page["items"][0]
    assert "embedding" not in one


def test_list_filters_by_text_and_category(client: TestClient, embed: FakeEmbedder) -> None:
    create(client)
    create(
        client,
        title="Resetting your password",
        content="Click Forgot password on the login page to get a link.",
        category="ACCOUNT",
    )

    by_text = client.get(URL, params={"q": "forgot"}).json()
    by_category = client.get(URL, params={"category": "BILLING"}).json()
    literal = client.get(URL, params={"q": "%"}).json()

    assert [a["title"] for a in by_text["items"]] == ["Resetting your password"]
    assert [a["title"] for a in by_category["items"]] == ["Changing your plan"]
    assert literal["total"] == 0  # % is plain text, not a wildcard


def test_update_text_re_embeds(client: TestClient, embed: FakeEmbedder) -> None:
    created = create(client)
    embed.calls.clear()

    response = client.put(
        f"{URL}/{created['id']}", json={**ARTICLE, "content": "New steps: Billing, Plans, Save."}
    )

    assert response.status_code == 200
    assert response.json()["content"] == "New steps: Billing, Plans, Save."
    assert len(embed.calls) == 1


def test_update_category_only_does_not_re_embed(client: TestClient, embed: FakeEmbedder) -> None:
    created = create(client)
    embed.calls.clear()

    response = client.put(f"{URL}/{created['id']}", json={**ARTICLE, "category": "GENERAL"})

    assert response.status_code == 200
    assert response.json()["category"] == "GENERAL"
    assert embed.calls == []


def test_delete(client: TestClient, embed: FakeEmbedder) -> None:
    created = create(client)

    assert client.delete(f"{URL}/{created['id']}").status_code == 204
    assert client.get(f"{URL}/{created['id']}").status_code == 404


def test_duplicate_title_is_409_case_ignored(client: TestClient, embed: FakeEmbedder) -> None:
    create(client)
    embed.calls.clear()

    response = client.post(URL, json={**ARTICLE, "title": "CHANGING your plan"})

    assert response.status_code == 409
    assert response.json()["code"] == "DUPLICATE_TITLE"
    assert "title" in response.json()["field_errors"]
    assert embed.calls == []  # checked before paying for an embedding


def test_rename_onto_another_title_is_409(client: TestClient, embed: FakeEmbedder) -> None:
    create(client)
    other = create(client, title="Invoices", content="Download invoices from Billing, History.")

    response = client.put(f"{URL}/{other['id']}", json=ARTICLE)

    assert response.status_code == 409


def test_keeping_its_own_title_is_fine(client: TestClient, embed: FakeEmbedder) -> None:
    created = create(client)

    assert client.put(f"{URL}/{created['id']}", json=ARTICLE).status_code == 200


def test_embedding_failure_saves_nothing(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    def failing(texts: list[str]) -> list[list[float]]:
        raise EmbeddingError("Could not create embeddings.")

    monkeypatch.setattr(kb_service, "embed_documents", failing)

    response = client.post(URL, json=ARTICLE)

    assert response.status_code == 502
    assert response.json()["code"] == "EMBEDDING_FAILED"
    assert db.query(KbArticle).count() == 0


@pytest.mark.parametrize(
    "bad",
    [
        {"title": "ab"},
        {"title": "x" * 201},
        {"content": "too short"},
        {"content": "x" * 10001},
        {"category": "OTHER"},
        {"embedding": [1.0]},
    ],
)
def test_validation(client: TestClient, embed: FakeEmbedder, bad: dict) -> None:
    response = client.post(URL, json={**ARTICLE, **bad})

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_unknown_article_is_404(client: TestClient, embed: FakeEmbedder) -> None:
    assert client.get(f"{URL}/999").status_code == 404
    assert client.put(f"{URL}/999", json=ARTICLE).status_code == 404
    assert client.delete(f"{URL}/999").status_code == 404
