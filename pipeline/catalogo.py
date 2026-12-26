"""Qué se importa: fuentes, jurisdicciones y conceptos. Sin lógica."""
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
CRUDOS = RAIZ / "datos" / "crudos"
PROCESADOS = RAIZ / "datos" / "procesados"

ANIOS = range(2017, 2026)            # el IPC nacional arranca en diciembre de 2016
ANIOS_POBLACION = range(2022, 2026)  # las proyecciones anteriores no empalman con el Censo 2022

GOB = "https://www.argentina.gob.ar/sites/default/files/"

# id: (archivo local, url, firma esperada, organismo)
FUENTES = {
    "serie_funcion": ("serie_funcion.xlsx", GOB + "serie_ff-apnf_2.xlsx", "xlsx", "DNAP"),
    "serie_economica": ("serie_economica.xlsx", GOB + "serie_aif-apnf-2025.xlsx", "xlsx", "DNAP"),
    "poblacion": (
        "poblacion.pdf",
        "https://www.indec.gob.ar/ftp/cuadros/publicaciones/proyecciones_jurisdicciones_2022_2040.pdf",
        "pdf",
        "INDEC",
    ),
    "ipc": (
        "ipc.csv",
        "https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&limit=1000&format=csv",
        "csv",
        "INDEC",
    ),
    # Resultados y contexto social, para cruzar con el gasto
    "aprender_lengua": ("resultados/aprender_2025_lengua.csv", "https://ministeriodeeducaciondelanacion-my.sharepoint.com/:x:/g/personal/santiago_pomeranz_educacion_gob_ar/IQAO72ZpmrWPS5B5jXAnaP1JAdeRnrjddVPO7fXpEIT8AsQ?e=Rl14Gl&download=1", "csv", "Secretaría de Educación"),
    "aprender_matematica": ("resultados/aprender_2025_matematica.csv", "https://ministeriodeeducaciondelanacion-my.sharepoint.com/:x:/g/personal/santiago_pomeranz_educacion_gob_ar/IQCO2WWPegYkTKeidcU6XvnrAY4jm1DgTa6gCTAf9TBmUgU?e=VoJT3L&download=1", "csv", "Secretaría de Educación"),
    "matricula": ("resultados/matricula_2024.xlsx", "https://www.indec.gob.ar/ftp/cuadros/sociedad/010401_2025.xlsx", "xlsx", "Secretaría de Educación, publicado por INDEC"),
    "mortalidad_infantil": (
        "resultados/mortalidad_infantil.csv",
        "https://datos.salud.gob.ar/dataset/2eff770c-1c2b-4a22-9281-c3b5e9412086/resource/c1253897-d507-41f7-a3e1-6ed756e7243b/download/tasa-mortalidad-infantil-deis-1990-2024.csv",
        "csv", "Ministerio de Salud, DEIS",
    ),
    "nacidos_2023": (
        "resultados/nacidos_2023.csv",
        "https://datos.salud.gob.ar/dataset/d1350588-d8bb-4892-b21c-48738311e218/resource/40e722b8-72eb-49a0-89dc-5ee174bf63b4/download/nacimientos2023.csv",
        "csv", "Ministerio de Salud, DEIS",
    ),
    "nacidos_2024": (
        "resultados/nacidos_2024.csv",
        "https://datos.salud.gob.ar/dataset/d1350588-d8bb-4892-b21c-48738311e218/resource/ace82479-4659-4788-9609-5b98bc9081bd/download/nacimientos2024-.csv",
        "csv", "Ministerio de Salud, DEIS",
    ),
    "delitos": ("resultados/delitos.csv", "https://cloud-snic.minseg.gob.ar/Bases/SNIC/snic-provincias.csv", "csv", "Ministerio de Seguridad, SNIC"),
    "cobertura_salud": ("resultados/cobertura_salud_2022.xlsx", "https://www.indec.gob.ar/ftp/cuadros/poblacion/c2022_tp_salud_c1.xlsx", "xlsx", "INDEC, Censo 2022"),
    "vivienda": ("resultados/vivienda_2022.xlsx", "https://www.indec.gob.ar/ftp/cuadros/poblacion/cnphv2022_condiciones_habitacionales.xlsx", "xlsx", "INDEC, Censo 2022"),
    # Gasto municipal, aparte del provincial
    "municipios_ba": ("municipios_buenos_aires.pdf", "https://www.ec.gba.gov.ar/areas/Sub_Politica_Coord_Eco/CoordMunicipal/informe/Evoluci%C3%B3n%20de%20las%20Finanzas%20Municipales%202016%20%E2%80%93%202025.pdf", "pdf", "Economía bonaerense"),
}

_FUNCION = {
    2023: "gfyf_apnf_2023_-_trim._iv.xlsx",
    2024: "gfyf_apnf_2024_-_trim._iv_1.xlsx",
    2025: "gfyf_apnf_2025_-_trim._iv.xlsx",
}
_ECONOMICA = {
    2023: "ejecuciones_presupuestarias_apnf_2023_-_trim._iv.xlsx",
    2024: "ejecuciones_presupuestarias_apnf_2024_-_trim_iv_2.xls",
    2025: "ejecuciones_presupuestarias_apnf_2025_-_trim_iv.xls",
}
for _a in ANIOS:
    for _planilla, _nombres, _defecto in (
        ("funcion", _FUNCION, "gfyf_apnf_{}_-_trim._iv.xls"),
        ("economica", _ECONOMICA, "ejecuciones_presupuestarias_apnf_{}_-_trim._iv.xls"),
    ):
        _n = _nombres.get(_a, _defecto.format(_a))
        _ext = _n.rsplit(".", 1)[1]
        FUENTES[f"anual_{_planilla}_{_a}"] = (f"anuales/{_planilla}_{_a}.{_ext}", GOB + _n, _ext, "DNAP")

# código INDEC, id, nombre, hoja en serie de función, hoja en serie económica
JURISDICCIONES = [
    ("02", "caba", "Ciudad Autónoma de Buenos Aires", "CABA", "Ciudad"),
    ("06", "buenos-aires", "Buenos Aires", "Bs Aires", "Buenos Aires"),
    ("10", "catamarca", "Catamarca", "Catamarca", "Catamarca"),
    ("14", "cordoba", "Córdoba", "Córdoba", "Córdoba"),
    ("18", "corrientes", "Corrientes", "Corrientes", "Corrientes"),
    ("22", "chaco", "Chaco", "Chaco", "Chaco"),
    ("26", "chubut", "Chubut", "Chubut", "Chubut"),
    ("30", "entre-rios", "Entre Ríos", "Entre Ríos", "Entre Ríos"),
    ("34", "formosa", "Formosa", "Formosa", "Formosa"),
    ("38", "jujuy", "Jujuy", "Jujuy", "Jujuy"),
    ("42", "la-pampa", "La Pampa", "La Pampa", "La Pampa"),
    ("46", "la-rioja", "La Rioja", "La Rioja", "La Rioja"),
    ("50", "mendoza", "Mendoza", "Mendoza", "Mendoza"),
    ("54", "misiones", "Misiones", "Misiones", "Misiones"),
    ("58", "neuquen", "Neuquén", "Neuquén", "Neuquén"),
    ("62", "rio-negro", "Río Negro", "Río Negro", "Río Negro"),
    ("66", "salta", "Salta", "Salta", "Salta"),
    ("70", "san-juan", "San Juan", "San Juan", "San Juan"),
    ("74", "san-luis", "San Luis", "San Luis", "San Luis"),
    ("78", "santa-cruz", "Santa Cruz", "Santa Cruz", "Santa Cruz"),
    ("82", "santa-fe", "Santa Fe", "Santa Fe", "Santa Fe"),
    ("86", "santiago-del-estero", "Santiago del Estero", "Santiago del Estero", "Santiago del Estero"),
    ("90", "tucuman", "Tucumán", "Tucumán", "Tucumán"),
    ("94", "tierra-del-fuego", "Tierra del Fuego", "Tierra del Fuego", "Tierra del Fuego"),
]

# (fila en la serie, id, etiqueta normalizada, id del total que integra)
CONCEPTOS = {
    "funcion": [
        (10, "administracion", "administracion gubernamental", "total"),
        (11, "seguridad", "servicios de seguridad", "total"),
        (12, "servicios_sociales", "servicios sociales", "total"),
        (13, "salud", "salud", "servicios_sociales"),
        (14, "asistencia_social", "promocion y asistencia social", "servicios_sociales"),
        (15, "seguridad_social", "seguridad social", "servicios_sociales"),
        (16, "educacion_cultura", "educacion y cultura", "servicios_sociales"),
        (17, "ciencia_tecnica", "ciencia y tecnica", "servicios_sociales"),
        (18, "trabajo", "trabajo", "servicios_sociales"),
        (19, "vivienda_urbanismo", "vivienda y urbanismo", "servicios_sociales"),
        (20, "agua_alcantarillado", "agua potable y alcantarillado", "servicios_sociales"),
        (21, "otros_servicios_urbanos", "otros servicios urbanos", "servicios_sociales"),
        (22, "servicios_economicos", "servicios economicos", "total"),
        (23, "deuda_publica", "deuda publica", "total"),
        (24, "total", "total", None),
    ],
    "economica": [
        (10, "ingresos_corrientes", "i ingresos corrientes", "ingresos_totales"),
        (11, "tributarios", "tributarios", "ingresos_corrientes"),
        (12, "tributarios_provinciales", "de origen provincial", "tributarios"),
        (13, "tributarios_nacionales", "de origen nacional", "tributarios"),
        (14, "coparticipacion", "distribucion secundaria", "coparticipacion_y_educativo"),
        (15, "financiamiento_educativo", "ley de financiamiento educativo", "coparticipacion_y_educativo"),
        (16, "coparticipacion_y_educativo", "sub total", "tributarios_nacionales"),
        (17, "otros_nacionales", "otros de origen nacional", "tributarios_nacionales"),
        (18, "contribuciones_seguridad_social", "contribuciones a la seguridad social", "ingresos_corrientes"),
        (19, "no_tributarios", "no tributarios", "ingresos_corrientes"),
        (20, "regalias", "regalias", "no_tributarios"),
        (21, "otros_no_tributarios", "otros no tributarios", "no_tributarios"),
        (22, "venta_bienes_servicios", "vta bienes y serv", "ingresos_corrientes"),
        (23, "rentas_cobradas", "rentas de la propiedad", "ingresos_corrientes"),
        (24, "transferencias_corrientes_recibidas", "transferencias corrientes", "ingresos_corrientes"),
        (25, "gastos_corrientes", "ii gastos corrientes", "gastos_totales"),
        (26, "consumo", "gastos de consumo", "gastos_corrientes"),
        (27, "personal", "personal", "consumo"),
        (28, "bienes_consumo", "bienes de consumo", "consumo"),
        (29, "servicios", "servicios", "consumo"),
        (30, "intereses_y_rentas", "rentas de la propiedad", "gastos_corrientes"),
        (31, "prestaciones_seguridad_social", "prestaciones de la seguridad social", "gastos_corrientes"),
        (32, "transferencias_corrientes", "transferencias corrientes", "gastos_corrientes"),
        (33, "transferencias_corrientes_privado", "al sector privado", "transferencias_corrientes"),
        (34, "transferencias_corrientes_publico", "al sector publico", "transferencias_corrientes"),
        (35, "transferencias_corrientes_externo", "al sector externo", "transferencias_corrientes"),
        (36, "resultado_economico", "iii resultado economico", None),
        (38, "ingresos_capital", "iv ingresos de capital", "ingresos_totales"),
        (39, "recursos_propios_capital", "recursos propios de capital", "ingresos_capital"),
        (40, "transferencias_capital_recibidas", "transferencias de capital", "ingresos_capital"),
        (41, "disminucion_inversion_financiera", "disminucion de la inversion financiera", "ingresos_capital"),
        (42, "gastos_capital", "v gastos de capital", "gastos_totales"),
        (43, "inversion_real_directa", "inversion real directa", "gastos_capital"),
        (44, "transferencias_capital", "transferencias de capital", "gastos_capital"),
        (45, "transferencias_capital_privado", "al sector privado", "transferencias_capital"),
        (46, "transferencias_capital_publico", "al sector publico", "transferencias_capital"),
        (47, "transferencias_capital_externo", "al sector externo", "transferencias_capital"),
        (48, "inversion_financiera", "inversion financiera", "gastos_capital"),
        (49, "ingresos_totales", "vi ingresos totales", None),
        (50, "gastos_totales", "vii gastos totales", None),
        (51, "resultado_financiero", "viii resultado financiero", None),
        (52, "resultado_primario", "ix resultado primario", None),
        (53, "gastos_primarios", "x gastos primarios", None),
    ],
}

TOTAL = {"funcion": "total", "economica": "gastos_totales"}
APERTURA_SOCIAL = [c[1] for c in CONCEPTOS["funcion"] if c[3] == "servicios_sociales"]
