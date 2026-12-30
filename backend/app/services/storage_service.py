from datetime import datetime, timezone
import uuid


def build_object_key(ticket_id: str, sanitized_filename: str) -> str:
    now = datetime.now(timezone.utc)
    unique_id = uuid.uuid4().hex
    return f"tickets/{ticket_id}/{now:%Y}/{now:%m}/{unique_id}_{sanitized_filename}"
