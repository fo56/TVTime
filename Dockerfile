# Backend (FastAPI) image. Built and run by docker-compose.yml as the "api" service.
# On every container start it runs pending alembic migrations first, so pulling
# new code + relaunching is enough — no manual `alembic upgrade head` needed.
FROM python:3.12-slim

# No .pyc clutter, and print() output shows up in `docker compose logs` immediately
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv

# Install deps before copying code so code edits don't bust the pip cache layer
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY alembic.ini .
COPY alembic ./alembic
COPY app ./app

EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
