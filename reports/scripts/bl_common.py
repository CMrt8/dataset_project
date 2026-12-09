"""Chargement de BatteryLife (sous-jeu SNL / Sandia) sans exécuter le contenu des pickles.

Les fichiers ne référencent aucune classe (vérifié par un scan des opcodes) : dicts, listes, floats, None.
`RestrictedUnpickler` refuse tout import ; un pickle qui en demanderait un lève une erreur au lieu de l'exécuter.
"""
import io, json, pickle, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BL = ROOT / "raw_data" / "batterylife"
SNL_DIR = BL / "SNL" / "SNL"
LABELS = BL / "Life labels" / "Life labels" / "SNL_labels.json"

NAME_RE = re.compile(r"SNL_18650_(?P<chem>[A-Z]+)_(?P<temp>\d+)C_(?P<soc_lo>\d+)-(?P<soc_hi>\d+)_(?P<c_chg>[\d.]+)-(?P<c_dis>[\d.]+)C_(?P<rep>[a-z])")


class RestrictedUnpickler(pickle.Unpickler):
    def find_class(self, module, name):
        raise pickle.UnpicklingError(f"import refusé : {module}.{name}")


def load_pickle(path):
    with open(path, "rb") as fh:
        return RestrictedUnpickler(fh).load()


def load_labels():
    return json.loads(LABELS.read_text())


def parse_name(filename):
    m = NAME_RE.match(Path(filename).name)
    d = m.groupdict()
    return dict(chem=d["chem"], temp_c=int(d["temp"]), soc_lo=int(d["soc_lo"]), soc_hi=int(d["soc_hi"]),
                c_chg=float(d["c_chg"]), c_dis=float(d["c_dis"]), rep=d["rep"])


def cells():
    return sorted(SNL_DIR.glob("*.pkl"))
