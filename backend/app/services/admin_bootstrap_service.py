from datetime import datetime, timezone

from sqlalchemy import func

from app.extensions import db
from app.models.auth_session import AuthSession
from app.models.user import User, UserRole
from app.schemas.validators import validate_register_payload
from app.security.passwords import hash_password


def create_or_promote_admin(email: str, full_name: str, password: str) -> tuple[User, bool]:
    values = validate_register_payload(
        {
            "email": email,
            "full_name": full_name,
            "password": password,
            "department": "IT Operations",
            "job_title": "Administrator",
        }
    )
    user = (
        db.session.query(User)
        .filter(func.lower(User.email) == values["email"])
        .one_or_none()
    )
    created = user is None

    if user is None:
        user = User(
            full_name=values["full_name"],
            email=values["email"],
            password_hash=hash_password(values["password"]),
            role=UserRole.ADMIN,
            department=values["department"],
            job_title=values["job_title"],
            is_active=True,
        )
        db.session.add(user)
        db.session.flush()
    else:
        user.full_name = values["full_name"]
        user.password_hash = hash_password(values["password"])
        user.role = UserRole.ADMIN
        user.is_active = True

    db.session.query(AuthSession).filter(
        AuthSession.user_id == user.id,
        AuthSession.revoked_at.is_(None),
    ).update(
        {AuthSession.revoked_at: datetime.now(timezone.utc)},
        synchronize_session=False,
    )
    db.session.commit()
    return user, created
