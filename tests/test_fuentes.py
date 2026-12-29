import hashlib
import io
import json
import urllib.request

import pytest

from pipeline import descargar, novedades


@pytest.fixture
def revisar(monkeypatch, tmp_path):
    """Corre --revisar con tres fuentes ya bajadas; `respuestas` dice qué devuelve cada una."""
    def correr(respuestas):
        fuentes = {i: (f"{i}.pdf", f"https://{i}", "pdf", "") for i in "abc"}
        for i in fuentes:
            (tmp_path / f"{i}.pdf").write_bytes(b"%PDF")
        manifiesto = tmp_path / "manifiesto.json"
        manifiesto.write_text(json.dumps({i: {"sha256": hashlib.sha256(b"%PDF").hexdigest()} for i in fuentes}))

        def abrir(url):
            r = respuestas.get(url[-1], b"%PDF")
            if isinstance(r, Exception):
                raise r
            return r
        monkeypatch.setattr(descargar, "FUENTES", fuentes)
        monkeypatch.setattr(descargar, "CRUDOS", tmp_path)
        monkeypatch.setattr(descargar, "MANIFIESTO", manifiesto)
        monkeypatch.setattr(descargar, "abrir", abrir)
        monkeypatch.setattr("sys.argv", ["descargar", "--revisar"])
        return descargar.main()
    return correr


def test_revisar_avisa_solo_los_cambios(revisar, capsys):
    assert revisar({}) == 0
    assert revisar({"b": b"%PDF nuevo"}) == 1
    assert "cambió: b" in capsys.readouterr().out


@pytest.mark.parametrize("falla", [OSError("sin conexión"), b"<html>"])
def test_una_fuente_caida_no_frena_a_las_demas_ni_pasa_por_cambio(revisar, capsys, falla):
    assert revisar({"a": falla, "c": b"%PDF nuevo"}) == 2
    salida = capsys.readouterr()
    assert salida.out == "cambió: c\n1 fuentes con cambios\n"
    assert salida.err.startswith("no se pudo revisar a: ")


@pytest.mark.parametrize("caidas, llega", [(2, True), (3, False)])
def test_reintenta_antes_de_darla_por_caida(monkeypatch, caidas, llega):
    intentos = []

    def open_(self, pedido, timeout):
        intentos.append(pedido.full_url)
        if len(intentos) <= caidas:
            raise OSError("sin conexión")
        return io.BytesIO(b"ok")
    monkeypatch.setattr(urllib.request.OpenerDirector, "open", open_)
    monkeypatch.setattr(descargar.time, "sleep", lambda s: None)
    if llega:
        assert descargar.abrir("https://a") == b"ok"
    else:
        with pytest.raises(OSError):
            descargar.abrir("https://a")
    assert len(intentos) == 3


def test_novedades_distingue_una_pagina_caida(monkeypatch, capsys):
    paginas = "".join(f'<a href="/x/{n}">' for n in json.loads(novedades.CONOCIDOS.read_text())).encode()
    monkeypatch.setattr("sys.argv", ["novedades"])
    monkeypatch.setattr(novedades, "abrir", lambda url: paginas)
    assert novedades.main() == 0
    monkeypatch.setattr(novedades, "abrir", lambda url: paginas + b'<a href="/x/nueva_2026.xlsx">')
    assert novedades.main() == 1
    assert "planilla nueva: nueva_2026.xlsx" in capsys.readouterr().out
    monkeypatch.setattr(novedades, "abrir", lambda url: b"" if url.endswith("ejecuciones") else paginas)
    assert novedades.main() == 2
    assert "no se pudo revisar ejecuciones" in capsys.readouterr().err
