import csv

import pytest

from pipeline import resultados as res
from pipeline.catalogo import PROCESADOS


@pytest.fixture(scope="module")
def cruces():
    with open(PROCESADOS / "cruces.csv", newline="", encoding="utf-8") as f:
        return {(r["tema"], r["jurisdiccion"]): r for r in csv.DictReader(f)}


@pytest.mark.parametrize("gasta, obtiene, esperado", [
    (-1, 1, "mas"), (0, 1, "mas"), (1, 1, None),
    (1, -1, "menos"), (0, -1, "menos"), (-1, -1, None),
    (-1, 0, None), (0, 0, None), (1, 0, None),
])
def test_solo_afirma_cuando_el_resultado_se_distingue(gasta, obtiene, esperado):
    assert res.rendimiento(gasta, obtiene) == esperado


def test_dentro_del_margen_no_hay_diferencia():
    assert res.comparar(10, 9, 1) == 0
    assert res.comparar(10, 8, 1) == 1
    assert res.comparar(7, 9, 1) == -1


def test_las_parecidas_no_se_eligen_a_si_mismas_y_son_las_mas_cercanas():
    ctx = {"a": 10, "b": 12, "c": 30, "d": 9}
    assert res.parecidas("a", ctx, list(ctx), 2) == ["d", "b"]


def test_neuquen_no_tiene_dato_de_educacion_ni_sirve_para_comparar(cruces):
    assert cruces["educacion", "neuquen"]["rinde"] == "sin dato"
    assert cruces["educacion", "neuquen"]["resultado"] == ""
    assert all("neuquen" not in r["parecidas"].split() for (t, _), r in cruces.items() if t == "educacion")
    assert cruces["salud", "neuquen"]["resultado"]


def test_tucuman_y_tierra_del_fuego_no_se_cruzan():
    # en la planilla del censo sus códigos están intercambiados
    personas = {j: v[0] for j, v in res.tabla("cobertura_salud", 1).items()}
    assert personas["tucuman"] == 1727337
    assert personas["tierra-del-fuego"] == 184958


def test_en_las_tasas_menos_es_mejor(cruces):
    for tema in ("salud", "seguridad"):
        for (t, _), r in cruces.items():
            if t == tema and r["obtiene"] == "1":
                assert float(r["resultado"]) < float(r["resultado_parecidas"])


def test_homicidios_iguales_a_la_tasa_oficial():
    f = next(x for x in res.filas_csv("delitos", ";", "latin-1")
             if (x["provincia_id"], x["anio"], x["codigo_delito_snic_id"]) == ("82", "2024", "1"))
    assert (f["cantidad_victimas"], round(float(f["tasa_victimas"].replace(",", ".")), 1)) == ("179", 4.9)
