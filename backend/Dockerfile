# The part in Rust, compiled apart: the final image only receives the result. maturin 1.16.0.
FROM ghcr.io/pyo3/maturin@sha256:50bf2ff99eeff7b09332bad9baf4a5e925e2502304ae2f88f48ce8c06fd9957c AS native
COPY native /io
RUN maturin build --release --locked -o /wheels

FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --from=native /wheels /wheels
RUN pip install --no-cache-dir --no-deps /wheels/*.whl

COPY . .
RUN useradd --system --no-create-home app
USER app

EXPOSE 8000
# Migrations run on every start: Alembic does nothing when the schema is up to date.
CMD ["sh", "-c", "python -m alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*'"]
