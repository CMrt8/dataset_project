"""Sauvegarde et chargement des modèles, en local ou dans un bucket Cloud Storage.

La variable d'environnement MODEL_TARGET choisit la source :

- ``local`` (défaut) : fichiers dans ``models/`` à la racine du repo ;
- ``gcs`` : fichiers dans ``gs://$BUCKET_NAME/models/``. À la lecture, le
  fichier est téléchargé une fois dans un cache local (MODEL_CACHE_DIR,
  ``/tmp/dataset_project_models`` par défaut), puis relu depuis ce cache.

Usage en ligne de commande, pour envoyer des modèles déjà entraînés :

    uv run python -m dataset_project.registry upload soh_hgb.joblib rul_baseline.joblib
"""

import os
import sys
from functools import lru_cache
from pathlib import Path

import joblib

ROOT = Path(__file__).resolve().parents[2]
LOCAL_DIR = ROOT / "models"
GCS_PREFIX = "models"


def model_target() -> str:
    return os.environ.get("MODEL_TARGET", "local").lower()


def _bucket():
    # Import ici : inutile d'avoir les identifiants GCP pour travailler en local.
    from google.cloud import storage

    return storage.Client().bucket(os.environ["BUCKET_NAME"])


def upload_file(path: Path) -> str:
    """Envoie un fichier local dans le bucket et renvoie son adresse gs://."""
    path = Path(path)
    blob = _bucket().blob(f"{GCS_PREFIX}/{path.name}")
    blob.upload_from_filename(str(path))
    return f"gs://{blob.bucket.name}/{blob.name}"


def save_model(model, name: str) -> Path:
    """Enregistre le modèle dans models/, et dans le bucket si MODEL_TARGET=gcs."""
    LOCAL_DIR.mkdir(parents=True, exist_ok=True)
    path = LOCAL_DIR / name
    joblib.dump(model, path)
    print(f"Modèle enregistré : {path}")
    if model_target() == "gcs":
        print(f"Modèle envoyé     : {upload_file(path)}")
    return path


@lru_cache(maxsize=None)
def load_model(name: str):
    """Charge un modèle une seule fois par processus (mis en cache en mémoire)."""
    if model_target() == "gcs":
        path = Path(os.environ.get("MODEL_CACHE_DIR", "/tmp/dataset_project_models")) / name
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            _bucket().blob(f"{GCS_PREFIX}/{name}").download_to_filename(str(path))
    else:
        path = LOCAL_DIR / name
    return joblib.load(path)


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] != "upload":
        sys.exit("usage : python -m dataset_project.registry upload <fichier> [<fichier> ...]")
    for name in sys.argv[2:]:
        print(upload_file(LOCAL_DIR / Path(name).name))
