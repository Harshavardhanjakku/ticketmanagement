import argparse
from getpass import getpass

from app import create_app
from app.errors.exceptions import ValidationError
from app.services.admin_bootstrap_service import create_or_promote_admin


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Create or promote a local TicketDesk administrator."
    )
    parser.add_argument("--email", required=True, help="Email address for the admin account")
    parser.add_argument("--full-name", help="Admin's display name (prompted if omitted)")
    args = parser.parse_args()

    app = create_app()
    if not app.debug or app.testing:
        parser.error("This bootstrap command is restricted to development mode.")

    full_name = args.full_name or input("Admin full name: ").strip()
    password = getpass("Admin password (input hidden): ")
    confirmation = getpass("Confirm admin password: ")
    if password != confirmation:
        parser.error("The passwords did not match.")

    try:
        with app.app_context():
            user, created = create_or_promote_admin(args.email, full_name, password)
            account_email = user.email
    except ValidationError as error:
        for field, messages in error.errors.items():
            for message in messages:
                print(f"{field}: {message}")
        return 2

    action = "Created" if created else "Promoted/updated"
    print(f"{action} development admin account: {account_email}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
