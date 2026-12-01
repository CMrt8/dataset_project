# Raccourcis du projet. Les variables viennent du fichier .env (voir .env.sample).
-include .env
export

MODELS ?= soh_hgb.joblib soh_hgb.json rul_baseline.joblib

.PHONY: train_soh train_rul run_api bucket upload list_models service_account docker_build docker_run

# --- Entraînement (en local, données dans raw_data/) ---
train_soh:
	uv run python -m dataset_project.train_soh

train_rul:
	uv run python src/dataset_project/train.py

# --- API en local ---
run_api:
	uv run uvicorn api.fast:app --reload

# --- Bucket Cloud Storage (étape 2) ---
bucket:
	gcloud storage buckets create gs://$(BUCKET_NAME) --project=$(GCP_PROJECT) --location=$(GCP_REGION) --uniform-bucket-level-access

upload:
	MODEL_TARGET=gcs uv run python -m dataset_project.registry upload $(MODELS)

list_models:
	gcloud storage ls -l gs://$(BUCKET_NAME)/models/

# Compte de service de l'API Cloud Run : lecture seule sur le bucket des modèles
SERVICE_ACCOUNT ?= datasett-api@$(GCP_PROJECT).iam.gserviceaccount.com

service_account:
	gcloud iam service-accounts create datasett-api --project=$(GCP_PROJECT) --display-name="API DATASETT (Cloud Run)"
	gcloud storage buckets add-iam-policy-binding gs://$(BUCKET_NAME) --member=serviceAccount:$(SERVICE_ACCOUNT) --role=roles/storage.objectViewer

# --- Docker (étape 3) ---
IMAGE ?= datasett-api

# linux/amd64 : architecture de Cloud Run (obligatoire depuis un Mac Apple Silicon)
docker_build:
	docker build --platform linux/amd64 -t $(IMAGE) .

# Lance l'image en local, en lisant les modèles dans le bucket avec tes identifiants gcloud
docker_run:
	docker run --rm --platform linux/amd64 -p 8080:8080 \
		-e MODEL_TARGET=gcs -e BUCKET_NAME=$(BUCKET_NAME) -e GOOGLE_CLOUD_PROJECT=$(GCP_PROJECT) \
		-e GOOGLE_APPLICATION_CREDENTIALS=/gcp/adc.json \
		-v $(HOME)/.config/gcloud/application_default_credentials.json:/gcp/adc.json:ro \
		$(IMAGE)
