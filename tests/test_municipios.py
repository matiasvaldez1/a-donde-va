import csv

from pipeline import municipios as mun
from pipeline.catalogo import PROCESADOS


def test_cifras_leidas_a_mano_del_informe():
    cuadro = mun.leer()
    assert cuadro["total", 2025] == (11633687, 100.0)
    assert cuadro["salud", 2025] == (2458366, 21.1)
    assert cuadro["vivienda", 2016] == (634, 0.6)
    assert cuadro["residuos", 2024] == (775041, 11.3)


def test_las_funciones_que_se_muestran_suman_100():
    with open(PROCESADOS / "municipios_buenos_aires.csv", newline="", encoding="utf-8") as f:
        filas = [r for r in csv.DictReader(f) if r["anio"] == "2025" and r["concepto"] not in ("total", "servicios_sociales")]
    assert len(filas) == 12
    assert abs(sum(float(r["de_cada_100"]) for r in filas) - 100) < 0.01
