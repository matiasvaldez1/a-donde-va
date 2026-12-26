"""Busca planillas nuevas en las páginas oficiales. Sale con código 1 si hay.

  python -m pipeline.novedades             compara con las ya conocidas
  python -m pipeline.novedades --aceptar   las da por vistas
"""
import json
import re
import sys
import urllib.request

from .catalogo import CRUDOS

CONOCIDOS = CRUDOS / "enlaces.json"
PAGINA = (
    "https://www.argentina.gob.ar/economia/sechacienda/coordinacion-fiscal-provincial/"
    "ejecucion-presupuestaria-provincial/"
)


def enlaces(html):
    return {e.rsplit("/", 1)[1] for e in re.findall(r'href="([^"]+\.xlsx?)"', html)}


def main():
    hallados = set()
    for seccion in ("gastos-por", "ejecuciones"):
        pedido = urllib.request.Request(PAGINA + seccion, headers={"User-Agent": "datos-abiertos-cliente/1.0"})
        with urllib.request.urlopen(pedido, timeout=60) as r:
            nuevos = enlaces(r.read().decode("utf-8", "replace"))
        if len(nuevos) < 50:  # hoy cada página lista más de 80
            raise RuntimeError(f"{seccion}: solo {len(nuevos)} planillas, revisar si cambió la página")
        hallados |= nuevos
    if "--aceptar" in sys.argv:
        CONOCIDOS.write_text(json.dumps(sorted(hallados), indent=0) + "\n")
        return 0
    nuevas = sorted(hallados - set(json.loads(CONOCIDOS.read_text())))
    print("\n".join(f"planilla nueva: {n}" for n in nuevas) or "sin planillas nuevas")
    return 1 if nuevas else 0


if __name__ == "__main__":
    sys.exit(main())
