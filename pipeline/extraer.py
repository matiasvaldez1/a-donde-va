"""Convierte las fuentes crudas en los CSV de datos/procesados."""
import csv
import json

from .catalogo import (
    ANIOS, ANIOS_POBLACION, APERTURA_SOCIAL, CONCEPTOS, FUENTES, JURISDICCIONES, PROCESADOS, RAIZ, TOTAL,
)
from .planillas import leer_poblacion, leer_serie, ruta

# si varios avisos tocan el mismo dato, gana el primero de esta lista
PRIORIDAD = ["faltante", "estimado", "indeterminado"]


def cargar_avisos():
    return json.loads((RAIZ / "datos" / "avisos.json").read_text())


def conceptos_de(aviso):
    if aviso["alcance"] == "todo":
        return [c[1] for c in CONCEPTOS[aviso["planilla"]]]
    return APERTURA_SOCIAL if aviso["alcance"] == "apertura_social" else aviso["alcance"]


def estados(avisos):
    salida = {}
    for a in avisos:
        if a["efecto"] not in PRIORIDAD:
            continue
        for j in a["jurisdicciones"]:
            for anio in a["anios"]:
                for c in conceptos_de(a):
                    clave = (a["planilla"], j, anio, c)
                    previo = salida.get(clave, a["efecto"])
                    salida[clave] = min(previo, a["efecto"], key=PRIORIDAD.index)
    return salida


def montos():
    por_aviso = estados(cargar_avisos())
    for planilla in CONCEPTOS:
        leidos = list(leer_serie(planilla, ANIOS))
        # la DNAP carga ceros cuando no hay datos: un total en cero es un faltante
        vacios = {(j, a) for j, a, c, v, *_ in leidos if c == TOTAL[planilla] and not v}
        for j, a, c, v, hoja, celda in leidos:
            falta = (j, a) in vacios
            estado = "faltante" if falta or v is None else por_aviso.get((planilla, j, a, c), "informado")
            yield {
                "jurisdiccion": j, "anio": a, "planilla": planilla, "concepto": c,
                "monto_millones": "" if estado == "faltante" else round(v, 6),
                "estado": estado, "fuente": f"serie_{planilla}", "hoja": hoja, "celda": celda,
            }


def escribir(nombre, filas):
    filas = list(filas)
    with open(PROCESADOS / nombre, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(filas[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(filas)
    print(f"{nombre}: {len(filas)} filas")


def main():
    PROCESADOS.mkdir(parents=True, exist_ok=True)
    escribir("jurisdicciones.csv", ({"id": j, "codigo_indec": c, "nombre": n} for c, j, n, *_ in JURISDICCIONES))
    escribir("conceptos.csv", (
        {"planilla": p, "id": c, "integra": padre or ""} for p, cs in CONCEPTOS.items() for _, c, _, padre in cs
    ))
    escribir("montos.csv", montos())
    escribir("poblacion.csv", (
        {"jurisdiccion": j, "anio": a, "poblacion": t, "fuente": "poblacion", "pagina_pdf": pag}
        for (j, a), (t, _, _, pag) in leer_poblacion(ANIOS_POBLACION).items() if j != "pais"
    ))
    with open(ruta("ipc"), newline="") as f:
        filas = [{"mes": r["indice_tiempo"][:7], "indice": r["ipc_nivel_general_nacional"]} for r in csv.DictReader(f)]
    escribir("ipc.csv", filas)
    escribir("avisos.csv", (
        {"jurisdiccion": j, "anio": a, "planilla": v["planilla"],
         "alcance": v["alcance"] if isinstance(v["alcance"], str) else " ".join(v["alcance"]),
         "efecto": v["efecto"], "cita": v["cita"], "url": FUENTES[v["fuente"]][1]}
        for v in cargar_avisos() for j in v["jurisdicciones"] for a in v["anios"]
    ))


if __name__ == "__main__":
    main()
