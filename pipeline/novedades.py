"""Busca planillas nuevas en las páginas oficiales. Sale con 1 si hay y con 2 si no se pudo revisar.

  python -m pipeline.novedades             compara con las ya conocidas
  python -m pipeline.novedades --aceptar   las da por vistas
"""
import json
import re
import sys
from http.client import HTTPException

from .catalogo import CRUDOS
from .descargar import abrir

CONOCIDOS = CRUDOS / "enlaces.json"
PAGINA = (
    "https://www.argentina.gob.ar/economia/sechacienda/coordinacion-fiscal-provincial/"
    "ejecucion-presupuestaria-provincial/"
)


def enlaces(html):
    return {e.rsplit("/", 1)[1] for e in re.findall(r'href="([^"]+\.xlsx?)"', html)}


def main():
    hallados = set()
    fallas = 0
    for seccion in ("gastos-por", "ejecuciones"):
        try:
            nuevos = enlaces(abrir(PAGINA + seccion).decode("utf-8", "replace"))
            if len(nuevos) < 50:  # hoy cada página lista más de 80
                raise ValueError(f"solo {len(nuevos)} planillas, revisar si cambió la página")
        except (OSError, HTTPException, ValueError) as e:
            fallas += 1
            print(f"no se pudo revisar {seccion}: {e}", file=sys.stderr)
            continue
        hallados |= nuevos
    if "--aceptar" in sys.argv:
        if fallas:
            return 2
        CONOCIDOS.write_text(json.dumps(sorted(hallados), indent=0) + "\n")
        return 0
    nuevas = sorted(hallados - set(json.loads(CONOCIDOS.read_text())))
    print("\n".join(f"planilla nueva: {n}" for n in nuevas) or "sin planillas nuevas")
    if fallas:
        return 2
    return 1 if nuevas else 0


if __name__ == "__main__":
    sys.exit(main())
