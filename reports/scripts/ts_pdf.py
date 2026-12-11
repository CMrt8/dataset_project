"""Récap des séries temporelles en deux pages A4 : reports/series_temporelles_recap.md -> .pdf

Même chaîne que 08_pdf.py (markdown -> HTML -> Chrome sans interface), mise en page resserrée.
uv run --with markdown python reports/scripts/ts_pdf.py
"""
import base64, os, re, subprocess, sys, tempfile
from pathlib import Path
try:
    import markdown
except ModuleNotFoundError:
    if os.environ.get("PDF_REEXEC"): sys.exit("uv run --with markdown python reports/scripts/ts_pdf.py")
    os.environ["PDF_REEXEC"] = "1"; os.execvp("uv", ["uv", "run", "--with", "markdown", "python", __file__])
ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "reports/series_temporelles_recap.md"; OUT = SRC.with_suffix(".pdf"); FIG = ROOT / "reports/figures"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CSS = """
@page { size: A4; margin: 12mm 13mm 12mm 13mm;
  @bottom-right { content: counter(page) " / " counter(pages); font: 7.5pt 'Helvetica Neue', Arial, sans-serif; color: #718096; }
  @bottom-left { content: "Séries temporelles — D.A.T.A.S.E.T. — 8 décembre 2026"; font: 7.5pt 'Helvetica Neue', Arial, sans-serif; color: #718096; } }
:root { --ink:#1a202c; --muted:#4a5568; --line:#e2e8f0; --accent:#2b6cb0; --soft:#f7fafc; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 9pt; line-height: 1.38; color: var(--ink); margin: 0; }
h1 { font-size: 15pt; margin: 0 0 4pt; line-height: 1.15; }
h2 { font-size: 10pt; color: var(--accent); border-bottom: 1pt solid var(--accent); padding-bottom: 1pt; margin: 7pt 0 3pt; break-after: avoid; }
p { margin: 2.5pt 0; orphans: 3; widows: 3; }
ol, ul { padding-left: 13pt; margin: 2pt 0; } li { margin: 1pt 0; }
code { font-family: Menlo, Consolas, monospace; font-size: 7.3pt; background: var(--soft); padding: 0 2pt; border-radius: 2pt; }
table { border-collapse: collapse; margin: 4pt 0 5pt; font-size: 8pt; max-width: 100%; break-inside: avoid; }
th, td { border: 0.5pt solid #cbd5e0; padding: 1.6pt 5pt; text-align: left; vertical-align: top; }
th { background: #edf2f7; font-weight: 600; } th:empty, td:empty { border: none; background: none; width: 6pt; }
tbody tr:nth-child(even) td { background: #fafbfc; } tbody tr:nth-child(even) td:empty { background: none; }
figure { margin: 3pt 0 4pt; text-align: center; break-inside: avoid; } figure img { width: 100%; max-height: 56mm; object-fit: contain; }
figcaption { font-size: 7pt; color: var(--muted); margin-top: 1pt; }
.p2 { break-before: page; }
"""
def img(name):
    data = base64.b64encode((FIG / name).read_bytes()).decode()
    return (f'<figure><img src="data:image/png;base64,{data}"><figcaption>SOH (capacité déchargée / nominale) par cycle, '
            f'61 cellules Sandia ; bleu 15 °C, vert 25 °C, rouge 35 °C. <code>{name}</code></figcaption></figure>')
text = SRC.read_text(encoding="utf-8")
text = text.replace("## 5. Test 3", '<div class="p2"></div>\n\n## 5. Test 3')
html = markdown.Markdown(extensions=["tables", "sane_lists"]).convert(text)
html = re.sub(r"<p>FIGURE::([^<]+)</p>", lambda m: img(m.group(1)), html)
doc = f'<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Séries temporelles, récap</title><style>{CSS}</style></head><body>{html}</body></html>'
with tempfile.TemporaryDirectory() as tmp:
    src = Path(tmp) / "recap.html"; src.write_text(doc, encoding="utf-8")
    subprocess.run([CHROME, "--headless", "--disable-gpu", "--no-pdf-header-footer", f"--user-data-dir={tmp}/profile",
                    f"--print-to-pdf={OUT}", src.as_uri()], check=True, capture_output=True)
print(OUT)
