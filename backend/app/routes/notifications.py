from flask import Blueprint, g

from app.errors.exceptions import NotFoundError
from app.middleware.auth import require_auth
from app.services.notification_service import (
    list_notifications,
    mark_all_notifications_read,
    mark_notification_read,
)
from app.utils.responses import ok

notifications_bp = Blueprint("notifications", __name__, url_prefix="/api/v1/notifications")


@notifications_bp.get("")
@require_auth
def list_notifications_route():
    notifications = list_notifications(g.current_user.id)
    return ok(
        data={"notifications": [item.to_dict() for item in notifications]},
        message="Notifications retrieved successfully",
    )


@notifications_bp.patch("/<notification_id>/read")
@require_auth
def mark_notification_read_route(notification_id: str):
    notification = mark_notification_read(g.current_user.id, notification_id)
    if notification is None:
        raise NotFoundError("Notification not found.")
    return ok(data={"notification": notification.to_dict()}, message="Notification marked as read")


@notifications_bp.post("/read-all")
@require_auth
def mark_all_notifications_read_route():
    mark_all_notifications_read(g.current_user.id)
    return ok(data={}, message="All notifications marked as read")
