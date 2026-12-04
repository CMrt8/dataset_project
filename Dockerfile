# Image de l'API D.A.T.A.S.E.T. : le code seul, sans données ni modèles.
# Les modèles sont téléchargés depuis le bucket au démarrage (MODEL_TARGET=gcs).
FROM python:3.12-slim

# libgomp1 : bibliothèque OpenMP dont XGBoost a besoin (modèle de dégradation)
RUN apt-get update \
 && apt-get install -y --no-install-recommends libgomp1 \
 && rm -rf /var/lib/apt/lists/*

# uv, même version que sur nos postes
COPY --from=ghcr.io/astral-sh/uv:0.13.9 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PATH="/app/.venv/bin:$PATH"

WORKDIR /app

# 1. Dépendances seules : couche mise en cache tant que uv.lock ne change pas
COPY pyproject.toml uv.lock README.md .python-version ./
RUN uv sync --frozen --no-dev --no-install-project

# 2. Code du projet
COPY src src
COPY api api
RUN uv sync --frozen --no-dev

ENV MODEL_TARGET=gcs

# Cloud Run fournit le port dans $PORT (8080 par défaut)
CMD ["sh", "-c", "uvicorn api.fast:app --host 0.0.0.0 --port ${PORT:-8080}"]
