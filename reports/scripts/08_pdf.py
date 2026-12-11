"""Assemble tout le travail d'exploration en un seul PDF : reports/dataset_report.pdf.

Contenu : page de garde, sommaire, rapport complet (reports/dataset_report.md)
avec les 13 figures insérées dans leur section, puis en annexe les résultats
bruts de chaque script (reports/results/*.md).

Rendu : markdown -> HTML (bibliothèque `markdown`, non installée dans le projet,
d'où le --with) -> PDF avec Chrome sans interface.

uv run python reports/scripts/08_pdf.py   (se relance seul avec --with markdown)
"""

from __future__ import annotations

import base64
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

try:
    import markdown
except ModuleNotFoundError:
    # Lancé sans --with markdown (par ex. par la boucle 0*.py) : on se relance avec.
    import os
    import sys
    if os.environ.get("PDF_REEXEC"):
        sys.exit("Bibliothèque markdown introuvable : uv run --with markdown python reports/scripts/08_pdf.py")
    os.environ["PDF_REEXEC"] = "1"
    os.execvp("uv", ["uv", "run", "--with", "markdown", "python", __file__])

ROOT = Path(__file__).resolve().parents[2]
REPORT = ROOT / "reports" / "dataset_report.md"
FIG_DIR = ROOT / "reports" / "figures"
RES_DIR = ROOT / "reports" / "results"
OUT = ROOT / "reports" / "dataset_report.pdf"

CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    shutil.which("google-chrome") or "",
    shutil.which("chromium") or "",
]

CAPTIONS = {
    "01_manquants.png": "Part de valeurs manquantes par colonne",
    "01_batteries_periode.png": "Observations par batterie et période couverte",
    "02_distributions_soh_rul.png": "Distributions du SOH et du RUL",
    "02_soh_vs_rul.png": "SOH contre RUL, par chimie",
    "02_classes_selon_soh.png": "Classes de dégradation et de risque selon le SOH",
    "03_correlations.png": "Corrélations de Spearman entre colonnes numériques",
    "03_formules_generateur.png": "Formules du générateur retrouvées",
    "04_facteurs_degradation.png": "SOH selon les cycles, la chimie et l'âge",
    "04_classement_facteurs.png": "Classement des facteurs de dégradation",
    "05_trajectoires.png": "Trajectoires de SOH de 25 batteries par chimie",
    "05_vitesse_batteries.png": "Vitesse de vieillissement par batterie",
    "06_empreintes_synthetiques.png": "Empreintes du générateur synthétique",
    "07_baselines_soh.png": "Modèles de référence pour le SOH",
}

ANNEX_TITLES = {
    "01_structure_qualite": "Structure et qualité",
    "02_cibles": "Les quatre cibles",
    "03_fuites": "Fuites et colonnes dérivées",
    "04_facteurs": "Facteurs de dégradation",
    "05_trajectoires": "Trajectoires par batterie",
    "06_synthetique": "Caractère synthétique",
    "07_baselines": "Modèles de référence",
}

CSS = """
@page {
  size: A4;
  margin: 18mm 16mm 18mm 16mm;
  @bottom-right { content: counter(page) " / " counter(pages); font: 8pt 'Helvetica Neue', Arial, sans-serif; color: #718096; }
  @bottom-left { content: "Exploration de ev_battery_health.csv — D.A.T.A.S.E.T."; font: 8pt 'Helvetica Neue', Arial, sans-serif; color: #718096; }
}
@page :first { @bottom-right { content: none; } @bottom-left { content: none; } }
:root { --ink: #1a202c; --muted: #4a5568; --line: #e2e8f0; --accent: #2b6cb0; --soft: #f7fafc; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 9.6pt; line-height: 1.45; color: var(--ink); margin: 0; }
h1, h2, h3, h4 { line-height: 1.2; break-after: avoid; page-break-after: avoid; }
h1 { font-size: 20pt; margin: 0 0 8pt; }
h2 { font-size: 15pt; color: var(--accent); border-bottom: 1.5pt solid var(--accent); padding-bottom: 3pt; margin: 18pt 0 8pt; }
h3 { font-size: 11.5pt; margin: 14pt 0 5pt; }
h4 { font-size: 10pt; margin: 10pt 0 4pt; }
p, li { orphans: 3; widows: 3; }
ul, ol { padding-left: 16pt; }
li { margin: 2pt 0; }
code { font-family: Menlo, Consolas, monospace; font-size: 8.4pt; background: var(--soft); padding: 0.5pt 2.5pt; border-radius: 2pt; }
pre { background: var(--soft); border: 0.6pt solid var(--line); border-radius: 3pt; padding: 6pt 8pt; overflow-wrap: anywhere; white-space: pre-wrap; break-inside: avoid; }
pre code { background: none; padding: 0; }
table { border-collapse: collapse; margin: 6pt 0 10pt; font-size: 8pt; width: auto; max-width: 100%; break-inside: auto; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th, td { border: 0.5pt solid #cbd5e0; padding: 2.5pt 5pt; text-align: left; vertical-align: top; overflow-wrap: break-word; }
th { background: #edf2f7; font-weight: 600; overflow-wrap: anywhere; }
td code, th code { overflow-wrap: anywhere; }
tbody tr:nth-child(even) td { background: #fafbfc; }
hr { border: none; border-top: 0.6pt solid var(--line); margin: 14pt 0; }
blockquote { margin: 6pt 0; padding: 4pt 10pt; border-left: 3pt solid var(--accent); background: var(--soft); color: var(--muted); }
figure { margin: 10pt 0 12pt; break-inside: avoid; text-align: center; }
figure img { max-width: 100%; max-height: 120mm; }
figcaption { font-size: 8.2pt; color: var(--muted); margin-top: 3pt; }
.cover { height: 255mm; display: flex; flex-direction: column; justify-content: center; break-after: page; }
.cover .kicker { color: var(--accent); font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; font-size: 9pt; }
.cover h1 { font-size: 30pt; margin: 8pt 0 12pt; }
.cover .sub { font-size: 12pt; color: var(--muted); max-width: 140mm; }
.cover .meta { margin-top: 30pt; font-size: 9.5pt; color: var(--muted); border-top: 1pt solid var(--line); padding-top: 10pt; }
.cover .meta div { margin: 2pt 0; }
.toc { break-after: page; }
.toc h2 { margin-top: 0; }
.toc ul { list-style: none; padding-left: 0; }
.toc ul ul { padding-left: 14pt; }
.toc { font-size: 8.8pt; line-height: 1.3; }
.toc li { margin: 1pt 0; }
.toc a { color: var(--ink); text-decoration: none; }
.toc > ul > li > a { font-weight: 600; }
.annex-part { break-before: page; }
.annex-part h1 { font-size: 18pt; color: var(--accent); }
.annex { break-before: page; }
.annex > h2:first-child { margin-top: 0; }
.annex h2 { font-size: 12.5pt; }
.annex h3 { font-size: 10.5pt; }
.annex table { font-size: 7pt; }
.annex th, .annex td { padding: 2pt 3.5pt; }
.annex td:first-child { overflow-wrap: anywhere; }
a { color: var(--accent); }
.section-break { break-before: page; }
"""


def img_tag(name: str) -> str:
    path = FIG_DIR / name
    if not path.exists():
        raise SystemExit(f"Figure manquante : {path}")
    data = base64.b64encode(path.read_bytes()).decode()
    cap = CAPTIONS.get(name, name)
    return (f'<figure><img src="data:image/png;base64,{data}" alt="{cap}">'
            f"<figcaption>{cap} <code>{name}</code></figcaption></figure>")


def insert_figures(md_text: str) -> str:
    """Après chaque ligne « Script : … Figures : a.png, b.png », insère les images."""
    out = []
    for line in md_text.splitlines():
        out.append(line)
        if line.startswith("Script :") and ".png" in line:
            names = re.findall(r"`([^`]+\.png)`", line)
            for n in names:
                out.extend(["", f"FIGURE::{n}", ""])
    return "\n".join(out)


def fix_blocks(md_text: str) -> str:
    """La bibliothèque markdown exige une ligne vide avant un tableau ou une liste ; GitHub non."""
    out, prev = [], ""
    for line in md_text.splitlines():
        if re.match(r"  ([-*]|\d+\.) ", line):  # sous-liste à 2 espaces -> 4, comme l'attend markdown
            line = "  " + line
        s = line.lstrip()
        is_table = s.startswith("|")
        is_list = bool(re.match(r"([-*]|\d+\.) ", s)) and line == s
        p = prev.lstrip()
        prev_table = p.startswith("|")
        prev_list = bool(re.match(r"([-*]|\d+\.) ", p)) or prev.startswith("  ")
        if prev.strip() and ((is_table and not prev_table) or (is_list and not prev_list)):
            out.append("")
        out.append(line)
        prev = line
    return "\n".join(out)


def render(md_text: str) -> tuple[str, list]:
    md = markdown.Markdown(extensions=["tables", "fenced_code", "toc", "sane_lists"],
                           extension_configs={"toc": {"toc_depth": "2-3"}})
    html = md.convert(fix_blocks(md_text))
    html = re.sub(r"<p>FIGURE::([^<]+)</p>", lambda m: img_tag(m.group(1)), html)
    return html, md.toc_tokens


def build_html() -> str:
    text = REPORT.read_text(encoding="utf-8")
    # Le titre du markdown sert de page de garde ; on le retire du corps.
    lines = text.splitlines()
    assert lines[0].startswith("# "), "Le rapport doit commencer par un titre de niveau 1"
    body_md = insert_figures("\n".join(lines[1:]))
    # Chaque grande section (## 1., ## 2., …) commence sur une nouvelle page.
    body_md = re.sub(r"^## (\d+\. )", r'<div class="section-break"></div>\n\n## \1', body_md, flags=re.M)
    body_md = body_md.replace("## Annexe : fichiers", '<div class="section-break"></div>\n\n## Annexe : fichiers')
    body_html, toc_tokens = render(body_md)

    # Annexe : résultats bruts.
    annex_html, annex_toc = [], []
    for path in sorted(RES_DIR.glob("0*.md")):
        slug = path.stem
        title = f"Résultats bruts {slug[:2]} — {ANNEX_TITLES.get(slug, slug)}"
        anchor = f"annexe-{slug}"
        raw = path.read_text(encoding="utf-8")
        # Décale les titres d'un niveau pour qu'ils restent sous le titre de l'annexe.
        raw = re.sub(r"^(#{2,5}) ", lambda m: "#" + m.group(1) + " ", raw, flags=re.M)
        h, _ = render(raw)
        h = re.sub(r'<h([3-6]) id="', lambda m: f'<h{m.group(1)} id="{slug}-', h)
        annex_html.append(f'<section class="annex"><h2 id="{anchor}">{title}</h2>'
                          f"<p><code>reports/results/{path.name}</code>, sortie de "
                          f"<code>reports/scripts/{slug}.py</code>.</p>{h}</section>")
        annex_toc.append((anchor, title))

    def toc_list(tokens) -> str:
        if not tokens:
            return ""
        items = "".join(f'<li><a href="#{t["id"]}">{t["name"]}</a>{toc_list(t["children"])}</li>' for t in tokens)
        return f"<ul>{items}</ul>"

    annex_items = "".join(f'<li><a href="#{a}">{t}</a></li>' for a, t in annex_toc)
    toc = (f'<nav class="toc"><h2>Sommaire</h2>{toc_list(toc_tokens)}'
           f'<ul><li><a href="#partie-annexe">Résultats bruts des scripts</a><ul>{annex_items}</ul></li></ul></nav>')

    n_fig = len(CAPTIONS)
    cover = f"""
<section class="cover">
  <div class="kicker">Projet D.A.T.A.S.E.T. · Le Wagon</div>
  <h1>Exploration du jeu de données<br><code style="font-size:22pt">ev_battery_health.csv</code></h1>
  <div class="sub">Structure et qualité, les quatre cibles, fuites de la cible, facteurs de dégradation,
  trajectoires par batterie, caractère synthétique et recommandations pour les modèles.</div>
  <div class="meta">
    <div>2 décembre 2026 · V1 prévue le vendredi 5 décembre</div>
    <div>50 000 observations · 35 colonnes · {n_fig} figures · 7 scripts reproductibles</div>
    <div>Source : <code>reports/dataset_report.md</code>, figures <code>reports/figures/</code>,
    résultats bruts <code>reports/results/</code></div>
  </div>
</section>"""

    return f"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<title>Exploration ev_battery_health</title>
<style>{CSS}</style></head>
<body>
{cover}
{toc}
<main>{body_html}</main>
<section class="annex-part"><h1 id="partie-annexe">Résultats bruts des scripts</h1>
<p>Sorties complètes des scripts <code>01</code> à <code>07</code>, telles qu'écrites dans
<code>reports/results/</code>. Le rapport ci-dessus n'en cite que les chiffres utiles ; tout le détail est ici.</p></section>
{''.join(annex_html)}
</body></html>"""


def main() -> None:
    chrome = next((c for c in CHROME_CANDIDATES if c and Path(c).exists()), None)
    if chrome is None:
        raise SystemExit("Chrome ou Chromium introuvable : impossible d'imprimer le PDF.")
    html = build_html()
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "report.html"
        src.write_text(html, encoding="utf-8")
        subprocess.run([chrome, "--headless", "--disable-gpu", "--no-pdf-header-footer",
                        f"--user-data-dir={tmp}/profile", f"--print-to-pdf={OUT}", src.as_uri()],
                       check=True, capture_output=True, timeout=180)
    print(f"[pdf] {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1e6:.1f} Mo)")


if __name__ == "__main__":
    main()
