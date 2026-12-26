"""Baja las fuentes y registra hash y fecha.

  python -m pipeline.descargar               baja solo lo que falta
  python -m pipeline.descargar --revisar     informa qué cambió en origen, sin tocar nada
  python -m pipeline.descargar --actualizar  reemplaza lo que cambió
"""
import argparse
import hashlib
import json
import sys
import urllib.request
from datetime import datetime, timezone

from .catalogo import CRUDOS, FUENTES

MANIFIESTO = CRUDOS / "manifiesto.json"
FIRMAS = {"xlsx": b"PK\x03\x04", "xls": b"\xd0\xcf\x11\xe0", "pdf": b"%PDF", "csv": (
    b"indice_tiempo,", b"\xef\xbb\xbfindice_tiempo,", b"\xef\xbb\xbfjurisdiccion;", b"provincia_id;", b'"anio"',
)}


def verificar_tipo(contenido, tipo, url):
    # INDEC responde 200 con una página HTML cuando el archivo no existe
    if not contenido.startswith(FIRMAS[tipo]):
        raise ValueError(f"{url} no devolvió un {tipo}: empieza con {contenido[:30]!r}")


def bajar(url, tipo):
    pedido = urllib.request.Request(url, headers={"User-Agent": "datos-abiertos-cliente/1.0"})
    # las bases de Aprender están en un SharePoint que redirige con cookies
    abridor = urllib.request.build_opener(urllib.request.HTTPCookieProcessor())
    with abridor.open(pedido, timeout=120) as r:
        contenido = r.read()
    verificar_tipo(contenido, tipo, url)
    return contenido


def main():
    ap = argparse.ArgumentParser()
    grupo = ap.add_mutually_exclusive_group()
    grupo.add_argument("--revisar", action="store_true")
    grupo.add_argument("--actualizar", action="store_true")
    op = ap.parse_args()

    manifiesto = json.loads(MANIFIESTO.read_text()) if MANIFIESTO.exists() else {}
    cambios = 0
    for id_, (archivo, url, tipo, organismo) in FUENTES.items():
        destino = CRUDOS / archivo
        existe = destino.exists() and id_ in manifiesto
        if existe and not (op.revisar or op.actualizar):
            continue
        contenido = bajar(url, tipo)
        sha = hashlib.sha256(contenido).hexdigest()
        if existe and manifiesto[id_]["sha256"] == sha:
            continue
        cambios += 1
        print(("cambió: " if existe else "nuevo: ") + id_)
        if op.revisar:
            continue
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(contenido)
        manifiesto[id_] = {
            "archivo": archivo,
            "url": url,
            "organismo": organismo,
            "sha256": sha,
            "descargado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        MANIFIESTO.write_text(json.dumps(manifiesto, ensure_ascii=False, indent=2) + "\n")
    print(f"{cambios} fuentes con cambios")
    return 1 if op.revisar and cambios else 0


if __name__ == "__main__":
    sys.exit(main())
