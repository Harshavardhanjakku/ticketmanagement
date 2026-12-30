from app.extensions import db
from app.models.notification import Notification, NotificationType
from app.models.user_preferences import UserPreferences


def create_notification(
    user_id: str,
    title: str,
    message: str,
    notification_type: NotificationType,
    ticket_id: str | None = None,
) -> None:
    preferences = db.session.get(UserPreferences, user_id)
    if preferences is not None:
        preference_for_type = {
            NotificationType.ASSIGNMENT: preferences.email_on_assignment,
            NotificationType.STATUS: preferences.email_on_status_change,
            NotificationType.COMMENT: preferences.email_on_comment,
            NotificationType.ALERT: preferences.critical_alerts,
        }.get(notification_type, True)
        if not preference_for_type:
            return

    db.session.add(
        Notification(
            user_id=user_id,
            ticket_id=ticket_id,
            title=title,
            message=message,
            type=notification_type,
        )
    )


def list_notifications(user_id: str) -> list[Notification]:
    return (
        db.session.query(Notification)
        .filter(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .all()
    )


def mark_notification_read(user_id: str, notification_id: str) -> Notification | None:
    notification = (
        db.session.query(Notification)
        .filter(Notification.user_id == user_id, Notification.id == notification_id)
        .first()
    )
    if notification is None:
        return None
    notification.is_read = True
    db.session.commit()
    return notification


def mark_all_notifications_read(user_id: str) -> None:
    (
        db.session.query(Notification)
        .filter(Notification.user_id == user_id, Notification.is_read.is_(False))
        .update({Notification.is_read: True}, synchronize_session=False)
    )
    db.session.commit()
