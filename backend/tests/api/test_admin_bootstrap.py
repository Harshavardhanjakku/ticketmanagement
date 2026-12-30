import sys

import create_admin
from app.extensions import db
from app.models.auth_session import AuthSession
from app.models.user import UserRole
from app.services.admin_bootstrap_service import create_or_promote_admin
from app.services.auth_service import create_session
from app.security.passwords import verify_password
from tests.conftest import login_as, make_user


def test_admin_cli_reports_success_after_database_session_closes(app, monkeypatch, capsys):
    monkeypatch.setattr(create_admin, "create_app", lambda: app)
    app.debug = True
    app.testing = False
    monkeypatch.setattr(
        sys,
        "argv",
        [
            "create_admin.py",
            "--email",
            "cli-admin@example.com",
            "--full-name",
            "CLI Admin",
        ],
    )
    passwords = iter(("StrongPassword123", "StrongPassword123"))
    monkeypatch.setattr(create_admin, "getpass", lambda _prompt: next(passwords))

    assert create_admin.main() == 0
    assert "Created development admin account: cli-admin@example.com" in capsys.readouterr().out


def test_bootstrap_creates_admin_that_can_access_admin_api(client, app):
    with app.app_context():
        admin, created = create_or_promote_admin(
            "new-admin@example.com",
            "New Admin",
            "StrongerPassword123",
        )
        admin_email = admin.email

    assert created is True
    login_as(client, admin_email, "StrongerPassword123")
    response = client.get("/api/v1/users")
    assert response.status_code == 200


def test_bootstrap_promotes_existing_user_and_revokes_sessions(app):
    with app.app_context():
        user = make_user("existing-admin@example.com", "OldPassword123", UserRole.REQUESTER)
        session, _ = create_session(user)
        session_id = session.id

        updated, created = create_or_promote_admin(
            "EXISTING-ADMIN@example.com",
            "Updated Admin",
            "NewPassword456",
        )

        assert created is False
        assert updated.role == UserRole.ADMIN
        assert updated.is_active is True
        assert updated.full_name == "Updated Admin"
        assert verify_password("NewPassword456", updated.password_hash)
        assert not verify_password("OldPassword123", updated.password_hash)
        assert db.session.get(AuthSession, session_id).revoked_at is not None
