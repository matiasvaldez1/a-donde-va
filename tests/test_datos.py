import pytest

from pipeline import validar
from pipeline.catalogo import ANIOS_POBLACION
from pipeline.descargar import verificar_tipo
from pipeline.extraer import estados
from pipeline.planillas import leer_poblacion


@pytest.fixture
def montos():
    return validar.cargar_montos()


def test_los_datos_publicados_pasan_todos_los_controles():
    assert validar.main() == 0


# Cifras copiadas a mano de las planillas oficiales
@pytest.mark.parametrize("clave, valor", [
    (("funcion", "caba", 2025, "total"), 13751709.280299528),
    (("funcion", "buenos-aires", 2025, "salud"), 3078896.24794755),
    (("funcion", "formosa", 2025, "total"), 2746686.22225832),
    (("economica", "buenos-aires", 2025, "inversion_real_directa"), 1230123),
    (("economica", "caba", 2019, "personal"), 162083.30293251),
])
def test_cifras_conocidas(montos, clave, valor):
    assert montos[clave][0] == pytest.approx(valor)


def test_la_pampa_2025_es_faltante_y_no_cero(montos):
    assert montos["funcion", "la-pampa", 2025, "total"] == (None, "faltante")
    assert montos["economica", "la-pampa", 2025, "gastos_totales"] == (None, "faltante")


def test_un_cero_informado_sigue_siendo_cero(montos):
    assert montos["funcion", "buenos-aires", 2025, "otros_servicios_urbanos"] == (0.0, "informado")


def test_estimacion_de_apertura_no_marca_el_total(montos):
    assert montos["funcion", "santa-fe", 2018, "salud"][1] == "estimado"
    assert montos["funcion", "santa-fe", 2018, "total"][1] == "informado"


def test_gana_el_aviso_mas_grave():
    base = {"planilla": "funcion", "jurisdicciones": ["salta"], "anios": [2020], "alcance": "todo"}
    for orden in (["faltante", "estimado"], ["estimado", "faltante"]):
        r = estados([{**base, "efecto": e} for e in orden])
        assert r["funcion", "salta", 2020, "total"] == "faltante"


# Los controles tienen que detectar errores, no solo aprobar
def test_detecta_una_cifra_alterada(montos):
    k = ("funcion", "salta", 2023, "salud")
    montos[k] = (montos[k][0] * 1.05, montos[k][1])
    assert validar.sumas(montos) and validar.cruce_anual(montos)


def test_detecta_provincias_intercambiadas(montos):
    a, b = ("funcion", "salta", 2023), ("funcion", "chaco", 2023)
    for c in {k[3] for k in montos if k[0] == "funcion"}:
        montos[(*a, c)], montos[(*b, c)] = montos[(*b, c)], montos[(*a, c)]
    assert not validar.sumas(montos)  # las sumas cierran igual: lo encuentra el cruce
    assert validar.cruce_anual(montos)


def test_detecta_fila_ausente_faltante_no_declarado_y_salto(montos):
    k = ("funcion", "jujuy", 2022, "total")
    original = montos.pop(k)
    assert validar.cobertura(montos)
    montos[k] = (None, "faltante")
    assert validar.faltantes(montos)
    montos[k] = (original[0] * 2, "informado")
    assert validar.saltos(montos)


def test_detecta_poblacion_mal_leida():
    pob = leer_poblacion(ANIOS_POBLACION)
    t, v, m, p = pob["salta", 2025]
    pob["salta", 2025] = (t + 1000, v, m, p)
    assert len(validar.poblacion(pob)) == 2


def test_rechaza_el_html_que_indec_devuelve_por_archivos_inexistentes():
    with pytest.raises(ValueError):
        verificar_tipo(b"<!DOCTYPE html>", "xlsx", "url")


def test_reconoce_planillas_en_la_pagina_oficial():
    from pipeline.novedades import enlaces
    html = '<a href="https://x/files/a_2027.xlsx">a</a> <a href="/files/b.xls">b</a> <a href="/c.pdf">c</a>'
    assert enlaces(html) == {"a_2027.xlsx", "b.xls"}
