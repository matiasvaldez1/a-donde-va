"""Controles que frenan la publicación. Sale con código 1 si alguno falla."""
import csv
import hashlib
import json
import statistics
import sys

from . import municipios as mun
from . import resultados as res
from .calcular import ANIO_BASE, calcular, denominadores
from .catalogo import ANIOS, ANIOS_POBLACION, CONCEPTOS, CRUDOS, FUENTES, JURISDICCIONES, PROCESADOS, TOTAL
from .extraer import cargar_avisos
from .planillas import abrir, leer_anual, leer_poblacion, norm

IDS = [j[1] for j in JURISDICCIONES]

# Diferencias entre la serie y la planilla anual ya revisadas a mano: la serie es la versión corregida
REVISIONES = {
    ("funcion", 2021, "santa-fe", c) for c in ("servicios_sociales", "salud", "total")
}
# Gasto total que se aparta de la mediana del país: (planilla, año, jurisdicción) ya revisados
SALTOS_REVISADOS = set()

# Aprender 2025, 6º grado, % en satisfactorio o avanzado, todos los sectores: cifras oficiales difundidas
APRENDER_PUBLICADO = {
    "lengua": {"pais": 76.9, "caba": 88.1, "cordoba": 82.4, "chaco": 63.9, "santiago-del-estero": 66.9, "tucuman": 68.9,
               "la-pampa": 79.9, "la-rioja": 74.6, "mendoza": 78.5, "misiones": 72.9, "rio-negro": 77.5, "salta": 74.5,
               "san-juan": 73.6, "san-luis": 79.3, "santa-cruz": 79.2},
    "matematica": {"pais": 55.0, "caba": 74.5, "cordoba": 64.3, "chaco": 38.5, "tucuman": 44.7, "catamarca": 45.8,
                   "la-pampa": 57.5, "la-rioja": 46.4, "mendoza": 55.1, "misiones": 46.5, "rio-negro": 53.7, "salta": 51.0,
                   "san-juan": 47.9, "san-luis": 54.1, "santa-cruz": 49.1},
}

FORMULAS = {
    "resultado_economico": ("ingresos_corrientes", "gastos_corrientes"),
    "resultado_financiero": ("ingresos_totales", "gastos_totales"),
    "gastos_primarios": ("gastos_totales", "intereses_y_rentas"),
    "resultado_primario": ("ingresos_totales", "gastos_primarios"),
}


def cargar_montos():
    with open(PROCESADOS / "montos.csv", newline="", encoding="utf-8") as f:
        return {
            (r["planilla"], r["jurisdiccion"], int(r["anio"]), r["concepto"]):
            (float(r["monto_millones"]) if r["monto_millones"] else None, r["estado"])
            for r in csv.DictReader(f)
        }


def difiere(a, b, escala):
    return abs(a - b) > max(1.0, abs(escala) * 0.001)


def cobertura(montos):
    esperado = {(p, j, a, c[1]) for p, cs in CONCEPTOS.items() for c in cs for j in IDS for a in ANIOS}
    return [f"falta la fila {x}" for x in sorted(esperado - set(montos))] + [
        f"fila inesperada {x}" for x in sorted(set(montos) - esperado)
    ]


def faltantes(montos):
    declarados = {
        (a["planilla"], j, anio) for a in cargar_avisos() if a["efecto"] == "faltante"
        for j in a["jurisdicciones"] for anio in a["anios"]
    }
    hallados = {k[:3] for k, (_, estado) in montos.items() if estado == "faltante"}
    errores = [f"faltante sin declarar {x}" for x in sorted(hallados - declarados)]
    errores += [f"declarado faltante pero hay datos {x}" for x in sorted(declarados - hallados)]
    errores += [f"faltante con monto {k}" for k, (v, e) in montos.items() if (e == "faltante") != (v is None)]
    return errores


def sumas(montos):
    errores = []
    for p, conceptos in CONCEPTOS.items():
        hijos = {}
        for _, c, _, padre in conceptos:
            if padre:
                hijos.setdefault(padre, []).append(c)
        for j in IDS:
            for a in ANIOS:
                v = {c[1]: montos.get((p, j, a, c[1]), (None, ""))[0] for c in conceptos}
                if any(x is None for x in v.values()):
                    continue
                escala = v[TOTAL[p]]
                for padre, partes in hijos.items():
                    s = sum(v[c] for c in partes)
                    if difiere(s, v[padre], v[padre]):
                        errores.append(f"{p} {j} {a}: {padre} es {v[padre]:.1f} y sus partes suman {s:.1f}")
                if p == "economica":
                    for r, (x, y) in FORMULAS.items():
                        if difiere(v[x] - v[y], v[r], escala):
                            errores.append(f"{p} {j} {a}: {r} es {v[r]:.1f} y debería ser {v[x] - v[y]:.1f}")
    return errores


def cruce_anual(montos):
    errores = []
    for p in CONCEPTOS:
        for a in ANIOS:
            for (j, c), anual in leer_anual(p, a).items():
                serie, estado = montos.get((p, j, a, c), (None, "ausente"))
                if estado == "faltante":
                    if anual:
                        errores.append(f"{p} {j} {a} {c}: falta en la serie pero la anual trae {anual:.1f}")
                elif serie is None or difiere(serie, anual or 0, anual or 0):
                    if (p, a, j, c) not in REVISIONES:
                        errores.append(f"{p} {j} {a} {c}: serie {serie}, anual {anual}")
    return errores


def saltos(montos):
    errores = []
    for p in CONCEPTOS:
        for a in list(ANIOS)[1:]:
            t = {j: [montos.get((p, j, x, TOTAL[p]), (None,))[0] for x in (a - 1, a)] for j in IDS}
            crece = {j: y / x for j, (x, y) in t.items() if x and y}
            mediana = statistics.median(crece.values())
            errores += [
                f"{p} {j} {a}: el gasto total creció {v:.2f}x y la mediana fue {mediana:.2f}x"
                for j, v in crece.items()
                if not 0.7 < v / mediana < 1.4 and (p, a, j) not in SALTOS_REVISADOS
            ]
    return errores


def poblacion(pob=None):
    pob = pob or leer_poblacion(ANIOS_POBLACION)
    errores = []
    for a in ANIOS_POBLACION:
        ausentes = [j for j in ["pais", *IDS] if (j, a) not in pob]
        if ausentes:
            errores.append(f"población {a}: faltan {ausentes}")
            continue
        errores += [f"población {j} {a}: varones y mujeres no suman el total"
                    for j in ["pais", *IDS] if pob[j, a][0] != pob[j, a][1] + pob[j, a][2]]
        suma = sum(pob[j, a][0] for j in IDS)
        if abs(suma - pob["pais", a][0]) > 24:  # redondeos: hasta una persona por jurisdicción
            errores.append(f"población {a}: las jurisdicciones suman {suma} y el país {pob['pais', a][0]}")
    return errores


def ipc():
    with open(PROCESADOS / "ipc.csv", newline="") as f:
        serie = {r["mes"]: float(r["indice"]) for r in csv.DictReader(f)}
    meses = [f"{a}-{m:02}" for a in ANIOS for m in range(1, 13)]
    errores = [f"IPC sin {m}" for m in ["2016-12", *meses] if m not in serie]
    if serie.get("2016-12") != 100:
        errores.append("el IPC no tiene base diciembre 2016 = 100")
    return errores


def citas():
    """Cada aviso tiene que estar escrito, textual, en la fuente que cita."""
    textos, errores = {}, []
    for a in cargar_avisos():
        id_ = a["fuente"]
        if id_ not in textos:
            textos[id_] = norm(" ".join(str(c) for h in abrir(id_).values() for f in h for c in f if isinstance(c, str)))
        if norm(a["cita"]) not in textos[id_]:
            errores.append(f"cita no encontrada en {id_}: {a['cita']}")
        errores += [f"jurisdicción desconocida en aviso: {j}" for j in a["jurisdicciones"] if j not in IDS]
    return errores


def indicadores():
    """El archivo publicado está al día y sus cuentas cierran."""
    calculado = calcular()
    with open(PROCESADOS / "indicadores.csv", newline="", encoding="utf-8") as f:
        publicado = list(csv.DictReader(f))
    if publicado != [{k: "" if v is None else str(v) for k, v in r.items()} for r in calculado]:
        return ["indicadores.csv está desactualizado: correr pipeline.calcular"]
    errores, partes = [], {}
    con_100, padres = denominadores(), {(p, c[1]): c[3] for p, cs in CONCEPTOS.items() for c in cs}
    for r in calculado:
        clave = (r["planilla"], r["concepto"])
        nombre = f"{r['planilla']} {r['jurisdiccion']} {r['anio']} {r['concepto']}"
        valores = [r["monto_millones"], r["real_millones"]]
        if clave in con_100:
            valores.append(r["de_cada_100"])
        if r["anio"] in ANIOS_POBLACION:
            valores += [r["por_habitante"], r["real_por_habitante"]]
        elif r["por_habitante"] is not None:
            errores.append(f"{nombre}: hay valor por habitante sin población comparable")
        if any((v is None) != (r["estado"] == "faltante") for v in valores):
            errores.append(f"{nombre}: el estado {r['estado']} no coincide con los valores")
        if r["anio"] == ANIO_BASE and r["por_habitante"] != r["real_por_habitante"]:
            errores.append(f"{nombre}: en el año base lo real y lo nominal tienen que ser iguales")
        if padres[clave] and padres[clave] == con_100.get(clave) and r["de_cada_100"] is not None:
            k = (r["planilla"], r["jurisdiccion"], r["anio"], padres[clave])
            partes[k] = partes.get(k, 0) + r["de_cada_100"]
    return errores + [f"{k}: las partes suman {v:.2f} de cada 100" for k, v in partes.items() if abs(v - 100) > 0.1]


def resultados():
    """Los cruces están al día y sus insumos reproducen cifras oficiales ya publicadas."""
    errores = []
    for nombre, filas in (("cruces.csv", res.cruces()), ("condiciones.csv", res.condiciones())):
        with open(PROCESADOS / nombre, newline="", encoding="utf-8") as f:
            if list(csv.DictReader(f)) != [{k: str(v) for k, v in r.items()} for r in filas]:
                errores.append(f"{nombre} está desactualizado: correr pipeline.resultados")
    for materia, publicado in APRENDER_PUBLICADO.items():
        calculado = res.aprender(materia)
        errores += [f"Aprender {materia} {j}: calculado {calculado[j]:.1f}, publicado {v}"
                    for j, v in publicado.items() if abs(calculado[j] - v) > 0.11]
    cobertura = res.tabla("cobertura_salud", 1)
    errores += [f"cobertura de salud {j}: las partes no suman" for j, v in cobertura.items() if sum(v[1:4]) != v[0]]
    matricula = res.tabla("matricula", 0)
    errores += [f"matrícula {j}: estatal y privado no suman" for j, v in matricula.items() if v[1] + v[2] != v[0]]
    return errores


def municipios():
    """El cuadro municipal cierra y reproduce los porcentajes que publica el informe."""
    with open(PROCESADOS / "municipios_buenos_aires.csv", newline="", encoding="utf-8") as f:
        if list(csv.DictReader(f)) != [{k: str(v) for k, v in r.items()} for r in mun.filas()]:
            return ["municipios_buenos_aires.csv está desactualizado: correr pipeline.municipios"]
    cuadro, errores = mun.leer(), []
    for a in mun.ANIOS:
        v = {c: cuadro[c, a][0] for c, _ in mun.FUNCIONES}
        sociales = sum(v[c] for c in mun.SOCIALES)
        total = sum(x for c, x in v.items() if c not in mun.SOCIALES and c != "total")
        # montos publicados sin decimales: cada sumando puede arrastrar medio millón
        errores += [f"municipios {a}: {n} suman {s} y el informe dice {v[c]}"
                    for n, s, c in (("los servicios sociales", sociales, "servicios_sociales"), ("las finalidades", total, "total")) if abs(s - v[c]) > 5]
        errores += [f"municipios {a} {c}: el peso no coincide con el publicado"
                    for c, _ in mun.FUNCIONES if abs(100 * v[c] / v["total"] - cuadro[c, a][1]) > 0.06]
    return errores


def hashes():
    manifiesto = json.loads((CRUDOS / "manifiesto.json").read_text())
    errores = []
    for id_, (archivo, *_) in FUENTES.items():
        real = hashlib.sha256((CRUDOS / archivo).read_bytes()).hexdigest()
        if manifiesto.get(id_, {}).get("sha256") != real:
            errores.append(f"{archivo} no coincide con el manifiesto")
    return errores


def main():
    m = cargar_montos()
    controles = [
        ("archivos originales intactos", hashes()),
        ("24 jurisdicciones, todos los años y conceptos", cobertura(m)),
        ("faltantes declarados", faltantes(m)),
        ("las partes suman el total", sumas(m)),
        ("serie contra planillas anuales", cruce_anual(m)),
        ("sin saltos anormales", saltos(m)),
        ("población", poblacion()),
        ("IPC completo", ipc()),
        ("avisos citados textualmente", citas()),
        ("indicadores calculados", indicadores()),
        ("resultados y cruces", resultados()),
        ("municipios bonaerenses", municipios()),
    ]
    for nombre, errores in controles:
        print(("ok     " if not errores else "FALLA  ") + nombre)
        for e in errores[:15]:
            print("         " + e)
        if len(errores) > 15:
            print(f"         y {len(errores) - 15} más")
    return 1 if any(e for _, e in controles) else 0


if __name__ == "__main__":
    sys.exit(main())
