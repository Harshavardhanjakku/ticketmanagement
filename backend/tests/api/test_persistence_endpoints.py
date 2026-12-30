from app.extensions import db
from app.models.notification import Notification, NotificationType
from app.models.user import User, UserRole
from app.models.user_preferences import UserPreferences
from app.services.notification_service import create_notification
from tests.conftest import login_as, make_user


def test_notification_preferences_control_in_app_alerts(app):
    with app.app_context():
        user = make_user("quiet-user@example.com", "Password123", UserRole.REQUESTER)
        db.session.add(UserPreferences(user_id=user.id, email_on_comment=False))
        db.session.commit()

        create_notification(
            user.id,
            "New comment",
            "A comment was added.",
            NotificationType.COMMENT,
        )

        assert Notification.query.filter_by(user_id=user.id).count() == 0


def test_preferences_and_notifications_persist_in_database(client, app):
    with app.app_context():
        make_user("prefs-requester@example.com", "Password123", UserRole.REQUESTER)
        agent = make_user("prefs-agent@example.com", "Password123", UserRole.SUPPORT_AGENT)
        agent_id = agent.id
        make_user("prefs-admin@example.com", "Password123", UserRole.ADMIN)

    login_as(client, "prefs-requester@example.com", "Password123")
    preferences = {
        "theme": "dark",
        "compactTables": True,
        "defaultPageSize": 20,
        "notifications": {
            "emailOnAssignment": False,
            "emailOnStatusChange": True,
            "emailOnComment": False,
            "criticalAlerts": True,
            "weeklyDigest": True,
        },
    }
    saved = client.put("/api/v1/users/me/preferences", json=preferences)
    assert saved.status_code == 200
    assert saved.get_json()["data"]["preferences"] == preferences

    client.post("/api/v1/auth/logout")
    login_as(client, "prefs-admin@example.com", "Password123")
    created = client.post(
        "/api/v1/tickets",
        json={
            "title": "New critical incident",
            "description": "A critical database service outage needs urgent support.",
            "category": "INFRASTRUCTURE",
            "priority": "CRITICAL",
            "assigned_to": agent_id,
        },
    )
    assert created.status_code == 201
    ticket_id = created.get_json()["data"]["ticket"]["id"]
    client.post("/api/v1/auth/logout")

    login_as(client, "prefs-agent@example.com", "Password123")
    notifications = client.get("/api/v1/notifications").get_json()["data"]["notifications"]
    assert len(notifications) == 1
    notification_id = notifications[0]["id"]
    assert notifications[0]["ticket_id"] == ticket_id
    assert client.patch(f"/api/v1/notifications/{notification_id}/read").status_code == 200

    with app.app_context():
        persisted_preferences = db.session.get(UserPreferences, agent_id)
        assert persisted_preferences is None
        stored_notification = db.session.get(Notification, notification_id)
        assert stored_notification is not None
        assert stored_notification.is_read is True
        requester = User.query.filter_by(email="prefs-requester@example.com").one()
        stored_preferences = db.session.get(UserPreferences, requester.id)
        assert stored_preferences is not None
        assert stored_preferences.theme == "dark"
