"""Cruza el gasto con lo que se obtiene: aprendizajes, mortalidad infantil y homicidios.

Cada provincia se compara con las de situación social más parecida, no con todo el país. Solo se
afirma que una rinde más o menos cuando la diferencia supera el margen de error y se mantiene al
cambiar cuántas provincias se usan para comparar.
"""
import csv
from collections import defaultdict
from math import sqrt
from statistics import mean, median

from .calcular import leer
from .catalogo import CRUDOS, FUENTES, JURISDICCIONES
from .extraer import escribir
from .planillas import abrir, norm

ANIOS_GASTO = (2022, 2023, 2024)       # promedio de los últimos tres años con las 24 provincias
ANIOS_HOMICIDIOS = (2023, 2024, 2025)
PARES = (5, 4, 6)                      # el primero es el que se muestra; los otros prueban si se sostiene
MARGEN_GASTO = 0.10
MARGEN_APRENDER = 3.0                  # puntos: no todos los alumnos participan
# Participó el 23,2% de los alumnos: el informe oficial los publica solo a título informativo
SIN_REPRESENTATIVIDAD = {"neuquen"}

CODIGOS = {c: j for c, j, *_ in JURISDICCIONES}
NOMBRES = {norm(n): j for _, j, n, *_ in JURISDICCIONES}
NOMBRES[norm("Tierra del Fuego, Antártida e Islas del Atlántico Sur")] = "tierra-del-fuego"
IDS = list(CODIGOS.values())

# tema: (concepto de gasto, si un valor más alto es mejor)
TEMAS = {"educacion": ("educacion_cultura", True), "salud": ("salud", False), "seguridad": ("seguridad", False)}


def filas_csv(id_, separador=",", codificacion="utf-8-sig"):
    with open(CRUDOS / FUENTES[id_][0], newline="", encoding=codificacion) as f:
        return list(csv.DictReader(f, delimiter=separador))


def jurisdiccion(texto):
    """Por nombre: en la planilla del censo los códigos de Tucumán y Tierra del Fuego están cruzados."""
    limpio = norm(str(texto or "").replace("\xa0", " ").split("(")[0])
    return NOMBRES.get(limpio)


def tabla(id_, columna_nombre, hoja=None):
    """{jurisdicción: fila sin celdas vacías} de una planilla de INDEC."""
    hojas = abrir(id_)
    filas = hojas[hoja] if hoja else list(hojas.values())[-1]
    salida = {}
    for fila in filas:
        j = jurisdiccion(fila[columna_nombre]) if len(fila) > columna_nombre else None
        if j:
            salida[j] = [v for v in fila[columna_nombre + 1:] if isinstance(v, (int, float))]
    if set(salida) != set(IDS):
        raise ValueError(f"{id_}: faltan {set(IDS) - set(salida)}")
    return salida


def aprender(materia, sector=None):
    """{jurisdicción: % en nivel satisfactorio o avanzado}. La base trae alumnos ponderados por celda."""
    filas = filas_csv(f"aprender_{materia}", ";")
    niveles = [c for c in filas[0] if "desemp_" in c]
    if [n.split("desemp_")[1] for n in niveles] != ["Por_debajo_del_nivel_básico", "Básico", "Satisfactorio", "Avanzado"]:
        raise ValueError(f"cambiaron los niveles de Aprender: {niveles}")
    suma = defaultdict(lambda: [0.0] * 4)
    for f in filas:
        if sector and f["sector"] != sector:
            continue
        for j in (jurisdiccion(f["jurisdiccion"]), "pais"):
            for i, n in enumerate(niveles):
                suma[j][i] += float(f[n].strip().replace(",", ".") or 0)
    return {j: 100 * (v[2] + v[3]) / sum(v) for j, v in suma.items()}


def nacidos():
    """Nacimientos promedio por año, para saber cuánto puede variar por azar la mortalidad."""
    suma = defaultdict(int)
    for id_, separador in (("nacidos_2023", ";"), ("nacidos_2024", ",")):
        for f in filas_csv(id_, separador):
            j = CODIGOS.get(f["jurisdiccion_de_residencia_id"].zfill(2))
            if j:
                suma[j] += int(f["nacimientos_cantidad"])
    return {j: v / 2 for j, v in suma.items()}


def resultados():
    """{(tema, jurisdicción): (valor, error estándar)}; None cuando no hay un dato representativo."""
    lengua, matematica = aprender("lengua", "Estatal"), aprender("matematica", "Estatal")
    tmi = filas_csv("mortalidad_infantil")[-3:]
    if [f["indice_tiempo"][-4:] for f in tmi] != ["2022", "2023", "2024"]:
        raise ValueError("la serie de mortalidad infantil no termina en 2024")
    nacen = nacidos()
    poblacion = {(r["jurisdiccion"], int(r["anio"])): int(r["poblacion"]) for r in leer("poblacion.csv")}
    victimas = defaultdict(int)
    for f in filas_csv("delitos", ";", "latin-1"):
        if f["codigo_delito_snic_id"] == "1" and int(f["anio"]) in ANIOS_HOMICIDIOS:
            victimas[CODIGOS[f["provincia_id"]]] += int(f["cantidad_victimas"])
    salida = {}
    for j in IDS:
        salida["educacion", j] = None if j in SIN_REPRESENTATIVIDAD else (mean((lengua[j], matematica[j])), None)
        tasa = mean(float(f["mortalidad_infantil_" + j.replace("-", "")]) for f in tmi)
        salida["salud", j] = (tasa, tasa / sqrt(tasa * nacen[j] * len(tmi) / 1000))
        homicidios = 1e5 * victimas[j] / sum(poblacion[j, a] for a in ANIOS_HOMICIDIOS)
        salida["seguridad", j] = (homicidios, homicidios / sqrt(victimas[j]))
    return salida


def gastos():
    """Gasto promedio en pesos de 2025. Educación, por alumno estatal; el resto, por habitante."""
    ind = {(r["concepto"], r["jurisdiccion"], int(r["anio"])): r for r in leer("indicadores.csv") if r["planilla"] == "funcion"}
    alumnos = {j: v[1] for j, v in tabla("matricula", 0).items()}  # total, estatal, privado...
    salida = {}
    for tema, (concepto, _) in TEMAS.items():
        for j in IDS:
            f = [ind[concepto, j, a] for a in ANIOS_GASTO]
            salida[tema, j] = (
                1e6 * mean(float(x["real_millones"]) for x in f) / alumnos[j] if tema == "educacion"
                else mean(float(x["real_por_habitante"]) for x in f)
            )
    return salida


def contexto():
    """% de personas sin obra social ni prepaga: resume empleo informal y pobreza, y está para las 24."""
    return {j: 100 * (v[2] + v[3]) / v[0] for j, v in tabla("cobertura_salud", 1).items()}


def parecidas(j, ctx, disponibles, cuantas):
    return sorted((o for o in disponibles if o != j), key=lambda o: abs(ctx[o] - ctx[j]))[:cuantas]


def comparar(propio, referencia, margen):
    return 0 if abs(propio - referencia) <= margen else 1 if propio > referencia else -1


def rendimiento(gasta, obtiene):
    """'mas' si obtiene más sin gastar más, 'menos' si obtiene menos sin gastar menos.

    Gastar menos con resultados que no se distinguen no alcanza: puede ser falta de precisión, o gasto
    que hacen los municipios y acá no se ve.
    """
    if obtiene > 0 and gasta <= 0:
        return "mas"
    if obtiene < 0 and gasta >= 0:
        return "menos"
    return None


def leer_provincia(tema, j, gasto, resultado, ctx, cuantas):
    sube = 1 if TEMAS[tema][1] else -1
    disponibles = [o for o in IDS if resultado[tema, o]]
    pares = parecidas(j, ctx, disponibles, cuantas)
    ref_gasto = median(gasto[tema, o] for o in pares)
    ref_resultado = median(resultado[tema, o][0] for o in pares)
    valor, error = resultado[tema, j]
    if error is None:
        margen = MARGEN_APRENDER
    else:  # 95%: el error propio más el de la mediana de las parecidas
        margen = 1.96 * sqrt(error**2 + 1.57 * mean(resultado[tema, o][1] ** 2 for o in pares) / len(pares))
    gasta = comparar(gasto[tema, j], ref_gasto, MARGEN_GASTO * ref_gasto)
    obtiene = sube * comparar(valor, ref_resultado, margen)
    return pares, ref_gasto, ref_resultado, margen, gasta, obtiene


def cruces():
    gasto, resultado, ctx = gastos(), resultados(), contexto()
    for tema in TEMAS:
        for j in IDS:
            fila = {
                "tema": tema, "jurisdiccion": j, "gasto": round(gasto[tema, j]),
                "resultado": "", "margen": "", "sin_cobertura": round(ctx[j], 1), "parecidas": "",
                "gasto_parecidas": "", "resultado_parecidas": "", "gasta": "", "obtiene": "", "rinde": "sin dato",
            }
            if resultado[tema, j]:
                lecturas = [leer_provincia(tema, j, gasto, resultado, ctx, n) for n in PARES]
                pares, ref_gasto, ref_resultado, margen, gasta, obtiene = lecturas[0]
                rinde = {rendimiento(*x[4:]) for x in lecturas}
                fila.update(
                    resultado=round(resultado[tema, j][0], 1), margen=round(margen, 1), parecidas=" ".join(pares),
                    gasto_parecidas=round(ref_gasto), resultado_parecidas=round(ref_resultado, 1),
                    gasta=gasta, obtiene=obtiene, rinde=(rinde.pop() if len(rinde) == 1 else None) or "no concluye",
                )
            yield fila


def condiciones():
    """Condiciones de vida del censo. Sin cruce: dependen de décadas de obras y de varios niveles de gobierno."""
    vivienda, ctx = tabla("vivienda", 0, "Cuadro 1"), contexto()
    for j in IDS:
        yield {
            "jurisdiccion": j, "agua_red": round(vivienda[j][2], 1), "cloaca": round(vivienda[j][6], 1),
            "internet": round(vivienda[j][9], 1), "sin_cobertura": round(ctx[j], 1),
        }


def main():
    escribir("cruces.csv", cruces())
    escribir("condiciones.csv", condiciones())


if __name__ == "__main__":
    main()
