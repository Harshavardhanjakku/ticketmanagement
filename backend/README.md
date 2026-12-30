# TicketDesk Backend (Flask + PostgreSQL)

The Flask REST API stores users, sessions, tickets, comments, status history, notifications,
preferences, attachment metadata, and attachment bytes in PostgreSQL.

## Prerequisites
- Python 3.11+
- PostgreSQL 19 installed locally (Pytest uses SQLite in-memory by default unless `TEST_DATABASE_URL` is set)

## Local Setup

```bash
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` with your own PostgreSQL password and a generated `SECRET_KEY`.
Database settings are read only from this file/environment; do not commit `.env`.

```env
FLASK_ENV=development
SECRET_KEY=<unique-random-secret>
DATABASE_USER=postgres
DATABASE_PASSWORD=<your-local-postgresql-password>
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=ticketmanagement
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
SESSION_COOKIE_SECURE=false
```

## Database Migrations

```bash
flask --app wsgi db upgrade
```

## Create or Promote a Development Admin

After applying migrations, run the interactive bootstrap command from the `backend`
directory. It asks for the display name and prompts for the password twice without
echoing it. The password is bcrypt-hashed before it is saved. If the email already
belongs to an account, that account is promoted to Admin, its password is updated,
and its existing sessions are revoked.

```powershell
.\.venv\Scripts\python.exe .\create_admin.py --email admin@example.com
```

This command is restricted to development mode. It does not store credentials in
source code or print the password.

## Seed Development Data (Optional, Dev Only)

```bash
python3 seed.py
```

`seed.py` refuses to run when `FLASK_ENV=production`. If login access to the
sample accounts is needed, set `SEED_ADMIN_PASSWORD`, `SEED_AGENT_PASSWORD`,
and `SEED_REQUESTER_PASSWORD` through your local environment before running it;
do not use shared or committed passwords.

## Run the Server

Development:

```bash
flask --app wsgi run --host 127.0.0.1 --port 5000 --debug
```

Production-style WSGI (Gunicorn):

```bash
gunicorn -w 2 -b 0.0.0.0:5000 wsgi:app
```

## Run Tests

```bash
pytest -v
```

To run tests against a separate PostgreSQL test database (do not point tests at production data):

```bash
TEST_DATABASE_URL=postgresql+psycopg://<user>:<password>@localhost:5432/<test-database> pytest -v
```
