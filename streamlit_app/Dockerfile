# Image du front Streamlit : app.py seul, sans les modèles ni scikit-learn.
# Construite depuis le dossier streamlit_app/ (make front_build).
FROM python:3.12-slim

RUN pip install --no-cache-dir streamlit==1.67.0 requests==2.34.2

WORKDIR /app
COPY app.py .

# Cloud Run fournit le port dans $PORT (8080 par défaut)
CMD ["sh", "-c", "streamlit run app.py --server.port ${PORT:-8080} --server.address 0.0.0.0 --server.headless true"]
