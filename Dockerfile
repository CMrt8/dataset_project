FROM python:3.12-slim

WORKDIR /app

COPY . .

RUN pip install uv

RUN uv sync

CMD uv run uvicorn api.fast:app \
    --host 0.0.0.0 \
    --port 8000
