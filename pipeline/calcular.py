"""Indicadores derivados: por habitante, de cada $100 y en pesos de 2025.

Las funciones devuelven None cuando falta un dato: nunca cero.
"""
import csv
from statistics import mean

from .catalogo import ANIOS, CONCEPTOS, PROCESADOS, TOTAL
from .extraer import PRIORIDAD, escribir

ANIO_BASE = 2025

# Deflactar con el IPC promedio del año sobrestima el gasto real hasta 5,5% (CABA 2023) frente a
# hacerlo trimestre a trimestre. Al comparar dos años de una misma provincia, el error máximo medido
# en 849 pares también fue 5,5%. Una variación menor a este margen no se informa como suba ni baja.
MARGEN_REAL = 0.06


def por_habitante(millones, poblacion):
    return None if millones is None or not poblacion else millones * 1e6 / poblacion


def de_cada_100(millones, total):
    return None if millones is None or not total else 100 * millones / total


def promedio_anual(ipc, anio):
    """ipc: {'2017-01': índice}. Exige los 12 meses."""
    return mean(ipc[f"{anio}-{m:02}"] for m in range(1, 13))


def a_pesos_base(millones, ipc, anio):
    return None if millones is None else millones * promedio_anual(ipc, ANIO_BASE) / promedio_anual(ipc, anio)


def cambio_real(antes, despues):
    """'sube', 'baja' o 'estable'; None si falta alguno de los dos años."""
    if antes is None or despues is None or antes <= 0:
        return None
    variacion = despues / antes - 1
    if abs(variacion) < MARGEN_REAL:
        return "estable"
    return "sube" if variacion > 0 else "baja"


def denominadores():
    """{(planilla, concepto): total sobre el que se calcula 'de cada $100'}. Los resultados no llevan."""
    salida = {}
    for planilla, conceptos in CONCEPTOS.items():
        padres = {c: padre for _, c, _, padre in conceptos}
        for c in padres:
            raiz = c
            while padres[raiz]:
                raiz = padres[raiz]
            if raiz in (TOTAL[planilla], "ingresos_totales"):
                salida[planilla, c] = raiz
    return salida


def peor_estado(*estados):
    return min(estados, key=[*PRIORIDAD, "informado"].index)


def leer(nombre):
    with open(PROCESADOS / nombre, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def indicadores(filas, poblacion, ipc):
    totales = denominadores()
    montos = {
        (r["planilla"], r["jurisdiccion"], int(r["anio"]), r["concepto"]):
        (float(r["monto_millones"]) if r["monto_millones"] else None, r["estado"])
        for r in filas
    }
    for (p, j, a, c), (monto, estado) in montos.items():
        total, estado_total = montos.get((p, j, a, totales.get((p, c))), (None, estado))
        real = a_pesos_base(monto, ipc, a)
        habitantes = poblacion.get((j, a))
        yield {
            "jurisdiccion": j,
            "anio": a,
            "planilla": p,
            "concepto": c,
            "monto_millones": monto,
            "por_habitante": redondear(por_habitante(monto, habitantes), 0),
            "de_cada_100": redondear(de_cada_100(monto, total), 4),
            "real_millones": redondear(real, 2),
            "real_por_habitante": redondear(por_habitante(real, habitantes), 0),
            "estado": peor_estado(estado, estado_total),
        }


def redondear(valor, decimales):
    if valor is None:
        return None
    return round(valor, decimales) if decimales else int(round(valor))


def calcular():
    poblacion = {(r["jurisdiccion"], int(r["anio"])): int(r["poblacion"]) for r in leer("poblacion.csv")}
    ipc = {r["mes"]: float(r["indice"]) for r in leer("ipc.csv")}
    return list(indicadores(leer("montos.csv"), poblacion, ipc))


def main():
    ipc = {r["mes"]: float(r["indice"]) for r in leer("ipc.csv")}
    escribir("indicadores.csv", calcular())
    escribir("deflactor.csv", (
        {"anio": a, "ipc_promedio": round(promedio_anual(ipc, a), 4),
         f"factor_a_{ANIO_BASE}": round(a_pesos_base(1, ipc, a), 6)} for a in ANIOS
    ))


if __name__ == "__main__":
    main()
