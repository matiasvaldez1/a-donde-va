"""Lectura uniforme de .xls, .xlsx y del PDF de población."""
import re
import unicodedata

import openpyxl
import xlrd
from openpyxl.utils import get_column_letter
from pypdf import PdfReader

from .catalogo import CONCEPTOS, CRUDOS, FUENTES, JURISDICCIONES


def ruta(id_):
    return CRUDOS / FUENTES[id_][0]


def norm(texto):
    t = unicodedata.normalize("NFKD", str(texto or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def abrir(id_):
    """{hoja: [filas]}, con índices desde 0."""
    archivo = ruta(id_)
    if archivo.suffix == ".xls":
        libro = xlrd.open_workbook(str(archivo))
        return {h.name: [h.row_values(i) for i in range(h.nrows)] for h in libro.sheets()}
    libro = openpyxl.load_workbook(archivo, data_only=True)
    return {h.title: [list(f) for f in h.iter_rows(values_only=True)] for h in libro}


def numero(valor):
    return float(valor) if isinstance(valor, (int, float)) and not isinstance(valor, bool) else None


def coincide(planilla, celda, etiqueta):
    n = norm(celda)
    return n == etiqueta if planilla == "funcion" else n.startswith(etiqueta)


def leer_serie(planilla, anios):
    """Genera (jurisdicción, año, concepto, valor, hoja, celda) y falla si cambió el diseño."""
    libro = abrir(f"serie_{planilla}")
    for _, jid, _, hoja_f, hoja_e in JURISDICCIONES:
        hoja = hoja_f if planilla == "funcion" else hoja_e
        # una hoja trae doble espacio en el nombre
        real = next(h for h in libro if norm(h) == norm(hoja))
        filas = libro[real]
        columnas = {int(v): i for i, v in enumerate(filas[8]) if i and str(v).strip().isdigit()}
        for fila, concepto, etiqueta, _ in CONCEPTOS[planilla]:
            leida = filas[fila - 1][0]
            if not coincide(planilla, leida, etiqueta):
                raise ValueError(f"{planilla}/{real} fila {fila}: esperaba {etiqueta!r}, hay {leida!r}")
            for anio in anios:
                col = columnas[anio]
                yield jid, anio, concepto, numero(filas[fila - 1][col]), real, f"{get_column_letter(col + 1)}{fila}"


def leer_anual(planilla, anio):
    """{(jurisdicción, concepto): valor} desde la planilla de un solo año."""
    filas = next(iter(abrir(f"anual_{planilla}_{anio}").values()))
    ini = next(i for i, f in enumerate(filas) if norm(f[0]) in ("concepto", "finalidad y funcion"))
    columnas = {}
    for i, celda in enumerate(filas[ini]):
        n = norm(celda)
        if n in ("caba", "ciudad de buenos aires", "ciudad autonoma de buenos aires"):
            columnas["caba"] = i
        for _, jid, nombre, _, _ in JURISDICCIONES[1:]:
            if n == norm(nombre) or (jid == "tierra-del-fuego" and n.startswith("tierra del fuego")):
                columnas[jid] = i
    if len(columnas) != 24:
        raise ValueError(f"{planilla} {anio}: {len(columnas)} jurisdicciones reconocidas")
    salida, r = {}, ini + 1
    for _, concepto, etiqueta, _ in CONCEPTOS[planilla]:
        if concepto == "resultado_financiero":
            break  # los resultados cambian de orden; se controlan por fórmula
        while not coincide(planilla, filas[r][0], etiqueta):
            r += 1
        for jid, col in columnas.items():
            salida[jid, concepto] = numero(filas[r][col])
        r += 1
    return salida


def leer_poblacion(anios):
    """{(jurisdicción o 'pais', año): (total, varones, mujeres, página)}"""
    salida = {}
    for num, pagina in enumerate(PdfReader(str(ruta("poblacion"))).pages, 1):
        texto = pagina.extract_text()
        titulo = re.search(r"Cuadro 2\.(\d+)\s", texto)
        encabezado = re.search(r"\n2022 2023 2024 2025\s*\n", texto)
        if not titulo or not encabezado:
            continue
        orden = int(titulo[1])
        if orden == 1:
            jid = "pais"
        else:
            _, jid, nombre, _, _ = JURISDICCIONES[orden - 2]
            linea = norm(texto[titulo.start() : titulo.start() + 130])
            # INDEC escribe "Corientes" en el título
            if norm(nombre) not in linea.replace("corientes", "corrientes"):
                raise ValueError(f"Cuadro 2.{orden}: no corresponde a {nombre}")
        cifras = [int(x.replace(".", "")) for x in re.search(r"\nTotal ([\d. ]+)\n", texto)[1].split()]
        for i, anio in enumerate((2022, 2023, 2024, 2025)):
            if anio in anios:
                salida[jid, anio] = (*cifras[i * 3 : i * 3 + 3], num)
    return salida
