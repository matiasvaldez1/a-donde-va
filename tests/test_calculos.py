import pytest

from pipeline import calcular as c
from pipeline import validar

IPC = {f"{a}-{m:02}": v for a, v in ((2023, 100.0), (2025, 400.0)) for m in range(1, 13)}


@pytest.fixture(scope="module")
def ind():
    return {(r["planilla"], r["jurisdiccion"], r["anio"], r["concepto"]): r for r in c.calcular()}


def test_formulas():
    assert c.por_habitante(5, 1000) == 5000
    assert c.de_cada_100(25, 200) == 12.5
    assert c.a_pesos_base(10, IPC, 2023) == 40
    assert c.a_pesos_base(10, IPC, 2025) == 10


def test_sin_dato_no_da_cero():
    assert c.por_habitante(None, 1000) is None
    assert c.por_habitante(5, None) is None
    assert c.de_cada_100(None, 200) is None
    assert c.a_pesos_base(None, IPC, 2023) is None
    assert c.cambio_real(None, 5) is None


def test_un_cero_informado_da_cero():
    assert c.por_habitante(0.0, 1000) == 0
    assert c.de_cada_100(0.0, 200) == 0


def test_no_deflacta_con_un_anio_incompleto():
    with pytest.raises(KeyError):
        c.a_pesos_base(1, {k: v for k, v in IPC.items() if k != "2023-12"}, 2023)


@pytest.mark.parametrize("despues, esperado", [(105.9, "estable"), (94.1, "estable"), (106.1, "sube"), (93.9, "baja")])
def test_cambio_real_respeta_el_margen(despues, esperado):
    assert c.cambio_real(100, despues) == esperado


def test_ingresos_y_gastos_usan_su_propio_total():
    d = c.denominadores()
    assert d["economica", "personal"] == "gastos_totales"
    assert d["economica", "coparticipacion"] == "ingresos_totales"
    assert d["funcion", "salud"] == "total"
    assert ("economica", "resultado_primario") not in d


# Cifras que ya mostraba el prototipo, calculadas entonces con otro código
@pytest.mark.parametrize("jurisdiccion, concepto, pesos, cada_100", [
    ("caba", "total", 4465313, 100.0),
    ("caba", "educacion_cultura", 1151859, 25.8),
    ("caba", "otros_servicios_urbanos", 504619, 11.3),
    ("buenos-aires", "total", 2096636, 100.0),
    ("buenos-aires", "salud", 176508, 8.4),
    ("buenos-aires", "otros_servicios_urbanos", 0, 0.0),
    ("formosa", "total", 4383133, 100.0),
    ("formosa", "administracion", 825036, 18.8),
])
def test_reproduce_el_prototipo(ind, jurisdiccion, concepto, pesos, cada_100):
    r = ind["funcion", jurisdiccion, 2025, concepto]
    assert r["por_habitante"] == pesos
    assert r["de_cada_100"] == pytest.approx(cada_100, abs=0.05)


def test_la_pampa_2025_queda_vacia(ind):
    r = ind["funcion", "la-pampa", 2025, "total"]
    assert r["estado"] == "faltante"
    assert {r[k] for k in ("monto_millones", "por_habitante", "de_cada_100", "real_millones")} == {None}


def test_sin_valor_por_habitante_antes_de_2022(ind):
    r = ind["funcion", "santa-cruz", 2021, "total"]
    assert r["por_habitante"] is None and r["real_millones"] > 0


def test_el_control_detecta_un_archivo_desactualizado(monkeypatch):
    filas = c.calcular()
    filas[0]["por_habitante"] = 1
    monkeypatch.setattr(validar, "calcular", lambda: filas)
    assert validar.indicadores()
