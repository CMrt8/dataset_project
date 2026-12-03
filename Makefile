# Raccourcis du projet. Les variables viennent du fichier .env (voir .env.sample).
-include .env
export

MODELS ?= soh_hgb.joblib soh_hgb.json rul_baseline.joblib

.PHONY: train_soh train_rul run_api bucket upload list_models service_account docker_build docker_run artifact_repo docker_push cloud_run cloud_build deploy api_url front_service_account front_build front_run deploy_front front_url web_build web_run deploy_web web_url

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

# --- Cloud Run (étape 4) ---
ARTIFACT_REPO ?= datasett
SERVICE ?= datasett-api
IMAGE_URI = $(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT)/$(ARTIFACT_REPO)/$(IMAGE)

# À faire une seule fois : dépôt d'images + authentification de Docker
artifact_repo:
	gcloud artifacts repositories create $(ARTIFACT_REPO) --repository-format=docker --location=$(GCP_REGION) --project=$(GCP_PROJECT)
	gcloud auth configure-docker $(GCP_REGION)-docker.pkg.dev --quiet

docker_push:
	docker tag $(IMAGE) $(IMAGE_URI)
	docker push $(IMAGE_URI)

cloud_run:
	gcloud run deploy $(SERVICE) --image=$(IMAGE_URI) --region=$(GCP_REGION) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) \
		--service-account=$(SERVICE_ACCOUNT) --memory=2Gi \
		--set-env-vars=MODEL_TARGET=gcs,BUCKET_NAME=$(BUCKET_NAME) \
		--allow-unauthenticated

# Construction chez Google (Cloud Build) : n'envoie que le code, quelques Mo.
# Plus rapide que docker_build + docker_push quand la connexion montante est lente.
cloud_build:
	gcloud builds submit --tag=$(IMAGE_URI) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) --region=$(GCP_REGION)

# Construire, pousser et déployer en une commande
deploy: cloud_build cloud_run

api_url:
	@gcloud run services describe $(SERVICE) --region=$(GCP_REGION) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) --format="value(status.url)"

# --- Front Streamlit sur Cloud Run (étape 5) ---
FRONT_SERVICE ?= datasett-front
FRONT_IMAGE_URI = $(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT)/$(ARTIFACT_REPO)/$(FRONT_SERVICE)
FRONT_SERVICE_ACCOUNT ?= datasett-front@$(GCP_PROJECT).iam.gserviceaccount.com
API_URL ?= $(shell gcloud run services describe $(SERVICE) --region=$(GCP_REGION) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) --format="value(status.url)")

# À faire une seule fois : compte de service du front, sans aucun droit sur le projet
front_service_account:
	gcloud iam service-accounts create datasett-front --project=$(GCP_PROJECT) --display-name="Front Streamlit DATASETT (Cloud Run)"

front_build:
	gcloud builds submit streamlit_app --tag=$(FRONT_IMAGE_URI) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) --region=$(GCP_REGION)

front_run:
	gcloud run deploy $(FRONT_SERVICE) --image=$(FRONT_IMAGE_URI) --region=$(GCP_REGION) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) \
		--service-account=$(FRONT_SERVICE_ACCOUNT) --set-env-vars=API_URL=$(API_URL) \
		--allow-unauthenticated

deploy_front: front_build front_run

front_url:
	@gcloud run services describe $(FRONT_SERVICE) --region=$(GCP_REGION) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) --format="value(status.url)"

# --- Site React (frontend/) sur Cloud Run (étape 6) ---
# Build Vite + nginx (frontend/Dockerfile), construit par Cloud Build, servi par Cloud Run.
# Réutilise le compte de service du Streamlit, qui n'a aucun droit : le site est statique.
WEB_SERVICE ?= datasett-web
WEB_IMAGE_URI = $(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT)/$(ARTIFACT_REPO)/$(WEB_SERVICE)

# L'URL de l'API est figée dans le site au moment du build (variable VITE_API_URL).
web_build:
	gcloud builds submit frontend --config=frontend/cloudbuild.yaml \
		--substitutions=_IMAGE_URI=$(WEB_IMAGE_URI),_VITE_API_URL=$(API_URL) \
		--project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) --region=$(GCP_REGION)

web_run:
	gcloud run deploy $(WEB_SERVICE) --image=$(WEB_IMAGE_URI) --region=$(GCP_REGION) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) \
		--service-account=$(FRONT_SERVICE_ACCOUNT) --port=8080 --memory=256Mi --max-instances=3 \
		--allow-unauthenticated

deploy_web: web_build web_run

web_url:
	@gcloud run services describe $(WEB_SERVICE) --region=$(GCP_REGION) --project=$(GCP_PROJECT) --billing-project=$(GCP_PROJECT) --format="value(status.url)"
