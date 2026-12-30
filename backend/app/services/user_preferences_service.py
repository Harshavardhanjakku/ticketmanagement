from app.extensions import db
from app.models.user_preferences import UserPreferences

DEFAULT_PREFERENCES = {
    "theme": "light",
    "compact_tables": False,
    "default_page_size": 10,
    "email_on_assignment": True,
    "email_on_status_change": True,
    "email_on_comment": True,
    "critical_alerts": True,
    "weekly_digest": False,
}


def get_preferences(user_id: str) -> UserPreferences:
    preferences = db.session.get(UserPreferences, user_id)
    if preferences is None:
        preferences = UserPreferences(user_id=user_id, **DEFAULT_PREFERENCES)
        db.session.add(preferences)
        db.session.commit()
    return preferences


def update_preferences(user_id: str, values: dict[str, object]) -> UserPreferences:
    preferences = db.session.get(UserPreferences, user_id)
    if preferences is None:
        preferences = UserPreferences(user_id=user_id, **DEFAULT_PREFERENCES)
        db.session.add(preferences)
    for field, value in values.items():
        setattr(preferences, field, value)
    db.session.commit()
    return preferences
