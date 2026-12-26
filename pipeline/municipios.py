"""En qué gastan los 135 municipios bonaerenses, sumados. Sale del Anexo II del informe de Economía bonaerense."""
import re

from pypdf import PdfReader

from .extraer import escribir
from .planillas import norm, ruta

ANIOS = range(2016, 2026)
PAGINA = 58
# (concepto, comienzo de la etiqueta en el cuadro)
FUNCIONES = [
    ("concejo", "hcd p legislativo"),
    ("administracion", "administracion gubernamental p ejecutivo"),
    ("seguridad", "seguridad"),
    ("servicios_sociales", "servicios sociales"),
    ("salud", "salud"),
    ("asistencia_social", "promocion y asistencia social"),
    ("educacion_cultura", "educacion cultura y deportes"),
    ("vivienda", "vivienda"),
    ("alumbrado", "alumbrado publico"),
    ("residuos", "recoleccion de residuos barrido y limpieza"),
    ("obras_urbanismo", "obras publicas y resto de urbanismo"),
    ("transporte_ambiente", "transporte ecologia medio ambiente comercio etc"),
    ("deuda", "deuda publica intereses"),
    ("total", "total"),
]
SOCIALES = {"salud", "asistencia_social", "educacion_cultura", "vivienda", "alumbrado", "residuos", "obras_urbanismo"}
# Por cada año: monto, porcentaje del total y variación contra el año anterior
CIFRAS = re.compile(r"((?: *-?[\d.]+(?: -?\d+,\d %%){2}){%d})" % len(ANIOS))


def leer():
    """{(concepto, año): (millones de pesos, % publicado)}"""
    texto = " ".join(PdfReader(str(ruta("municipios_ba"))).pages[PAGINA - 1].extract_text().split())
    if "CONSOLIDADO 135 MUNICIPIOS (En millones de Pesos)" not in texto:
        raise ValueError(f"la página {PAGINA} ya no trae el consolidado de los 135 municipios")
    encabezado, cuerpo = texto.split("Var.%25/24 ")
    if re.findall(r"(\d{4}) %/ Total", encabezado) != [str(a) for a in ANIOS]:
        raise ValueError("cambiaron los años del cuadro")
    partes = CIFRAS.split(cuerpo)
    etiquetas = [norm(e) for e in partes[:-1:2]]
    if etiquetas != [e for _, e in FUNCIONES]:
        raise ValueError(f"cambiaron las funciones del cuadro: {etiquetas}")
    salida = {}
    for (concepto, _), cifras in zip(FUNCIONES, partes[1::2]):
        valores = re.findall(r"([\d.]+) (-?\d+,\d) % -?\d+,\d %", cifras)
        for anio, (monto, peso) in zip(ANIOS, valores):
            salida[concepto, anio] = (int(monto.replace(".", "")), float(peso.replace(",", ".")))
    return salida


def filas():
    cuadro = leer()
    for (concepto, anio), (monto, _) in cuadro.items():
        yield {
            "concepto": concepto, "anio": anio, "monto_millones": monto,
            "de_cada_100": round(100 * monto / cuadro["total", anio][0], 4), "integra": "servicios_sociales" if concepto in SOCIALES else "",
        }


def main():
    escribir("municipios_buenos_aires.csv", filas())


if __name__ == "__main__":
    main()
