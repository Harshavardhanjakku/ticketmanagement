from sqlalchemy import Boolean, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.extensions import db


class UserPreferences(db.Model):
    __tablename__ = "user_preferences"

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    theme: Mapped[str] = mapped_column(String(10), nullable=False, default="light")
    compact_tables: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    default_page_size: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    email_on_assignment: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    email_on_status_change: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    email_on_comment: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    critical_alerts: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    weekly_digest: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    def to_dict(self) -> dict[str, object]:
        return {
            "theme": self.theme,
            "compactTables": self.compact_tables,
            "defaultPageSize": self.default_page_size,
            "notifications": {
                "emailOnAssignment": self.email_on_assignment,
                "emailOnStatusChange": self.email_on_status_change,
                "emailOnComment": self.email_on_comment,
                "criticalAlerts": self.critical_alerts,
                "weeklyDigest": self.weekly_digest,
            },
        }
