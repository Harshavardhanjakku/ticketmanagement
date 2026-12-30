import pytest

from app.config import database_uri_from_env


def test_database_uri_is_built_from_environment_and_encodes_password(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("DATABASE_USER", "postgres")
    monkeypatch.setenv("DATABASE_PASSWORD", "test-value:/with-reserved-chars")
    monkeypatch.setenv("DATABASE_HOST", "localhost")
    monkeypatch.setenv("DATABASE_PORT", "5432")
    monkeypatch.setenv("DATABASE_NAME", "ticketmanagement")

    assert database_uri_from_env() == (
        "postgresql+psycopg://postgres:test-value%3A%2Fwith-reserved-chars@localhost:5432/ticketmanagement"
    )


def test_database_uri_requires_environment_configuration(monkeypatch):
    for key in (
        "DATABASE_URL",
        "DATABASE_USER",
        "DATABASE_PASSWORD",
        "DATABASE_HOST",
        "DATABASE_PORT",
        "DATABASE_NAME",
    ):
        monkeypatch.delenv(key, raising=False)

    with pytest.raises(RuntimeError, match="DATABASE_USER"):
        database_uri_from_env()
