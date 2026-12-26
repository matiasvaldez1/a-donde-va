/** De dónde sale cada dato. Las direcciones de los archivos se controlan contra datos/crudos/manifiesto.json. */
export interface Fuente { corto: string; nombre: string; organismo: string; url: string; para: string }

const GOB = "https://www.argentina.gob.ar/sites/default/files/";
const INDEC = "https://www.indec.gob.ar/ftp/cuadros/";
const APRENDER = "https://ministeriodeeducaciondelanacion-my.sharepoint.com/:x:/g/personal/santiago_pomeranz_educacion_gob_ar/";
const SALUD = "https://datos.salud.gob.ar/dataset/";

/** Archivos con los que se calcula el sitio. De cada uno hay una copia guardada. */
export const ARCHIVOS = {
  serie_funcion: { corto: "Ministerio de Economía, en qué gastan", nombre: "Gasto por finalidad y función de las provincias", organismo: "Ministerio de Economía de la Nación, DNAP", url: GOB + "serie_ff-apnf_2.xlsx", para: "A qué va la plata" },
  serie_economica: { corto: "Ministerio de Economía, cómo usan la plata y de dónde sale", nombre: "Esquema de ahorro, inversión y financiamiento de las provincias", organismo: "Ministerio de Economía de la Nación, DNAP", url: GOB + "serie_aif-apnf-2025.xlsx", para: "Cómo se usa y de dónde sale" },
  poblacion: { corto: "INDEC, población", nombre: "Proyecciones de población por jurisdicción, 2022 a 2040", organismo: "INDEC", url: INDEC + "publicaciones/proyecciones_jurisdicciones_2022_2040.pdf", para: "Los valores por habitante" },
  ipc: { corto: "INDEC, inflación", nombre: "Índice de precios al consumidor nacional", organismo: "INDEC, en datos.gob.ar", url: "https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&limit=1000&format=csv", para: "Los pesos de 2025" },
  aprender_lengua: { corto: "Aprender 2025, Lengua", nombre: "Aprender 2025, 6.º grado: base de Lengua", organismo: "Secretaría de Educación de la Nación", url: APRENDER + "IQAO72ZpmrWPS5B5jXAnaP1JAdeRnrjddVPO7fXpEIT8AsQ?e=Rl14Gl", para: "Los aprendizajes" },
  aprender_matematica: { corto: "Aprender 2025, Matemática", nombre: "Aprender 2025, 6.º grado: base de Matemática", organismo: "Secretaría de Educación de la Nación", url: APRENDER + "IQCO2WWPegYkTKeidcU6XvnrAY4jm1DgTa6gCTAf9TBmUgU?e=VoJT3L", para: "Los aprendizajes" },
  matricula: { corto: "INDEC, alumnos", nombre: "Alumnos de educación común por jurisdicción y sector, 2024", organismo: "Secretaría de Educación, publicado por INDEC", url: INDEC + "sociedad/010401_2025.xlsx", para: "El gasto por alumno estatal" },
  mortalidad_infantil: { corto: "Salud, mortalidad infantil", nombre: "Tasa de mortalidad infantil por jurisdicción, 1990 a 2024", organismo: "Ministerio de Salud de la Nación, DEIS", url: SALUD + "2eff770c-1c2b-4a22-9281-c3b5e9412086/resource/c1253897-d507-41f7-a3e1-6ed756e7243b/download/tasa-mortalidad-infantil-deis-1990-2024.csv", para: "La mortalidad infantil" },
  nacidos_2023: { corto: "Salud, nacidos 2023", nombre: "Nacidos vivos, 2023", organismo: "Ministerio de Salud de la Nación, DEIS", url: SALUD + "d1350588-d8bb-4892-b21c-48738311e218/resource/40e722b8-72eb-49a0-89dc-5ee174bf63b4/download/nacimientos2023.csv", para: "El margen de error de la mortalidad infantil" },
  nacidos_2024: { corto: "Salud, nacidos 2024", nombre: "Nacidos vivos, 2024", organismo: "Ministerio de Salud de la Nación, DEIS", url: SALUD + "d1350588-d8bb-4892-b21c-48738311e218/resource/ace82479-4659-4788-9609-5b98bc9081bd/download/nacimientos2024-.csv", para: "El margen de error de la mortalidad infantil" },
  delitos: { corto: "Seguridad, SNIC", nombre: "Delitos por provincia, Sistema Nacional de Información Criminal", organismo: "Ministerio de Seguridad de la Nación", url: "https://cloud-snic.minseg.gob.ar/Bases/SNIC/snic-provincias.csv", para: "Los homicidios" },
  cobertura_salud: { corto: "Censo 2022, cobertura de salud", nombre: "Población por tipo de cobertura de salud, Censo 2022", organismo: "INDEC", url: INDEC + "poblacion/c2022_tp_salud_c1.xlsx", para: "Qué provincias son parecidas" },
  vivienda: { corto: "Censo 2022, vivienda", nombre: "Condiciones habitacionales, Censo 2022", organismo: "INDEC", url: INDEC + "poblacion/cnphv2022_condiciones_habitacionales.xlsx", para: "Agua, cloacas e internet" },
  municipios_ba: { corto: "Economía bonaerense, Anexo II", nombre: "Evolución de las Finanzas Municipales 2016-2025", organismo: "Ministerio de Economía de la Provincia de Buenos Aires", url: "https://www.ec.gba.gov.ar/areas/Sub_Politica_Coord_Eco/CoordMunicipal/informe/Evoluci%C3%B3n%20de%20las%20Finanzas%20Municipales%202016%20%E2%80%93%202025.pdf", para: "En qué gastan los municipios bonaerenses" },
} satisfies Record<string, Fuente>;
export type ArchivoId = keyof typeof ARCHIVOS;

const doc = (corto: string, nombre: string, organismo: string, url: string, para: string): Fuente => ({ corto, nombre, organismo, url, para });
/** Documentos que respaldan una frase puntual. El número después de #page es la página del PDF. */
export const DOCUMENTOS = {
  aprender_informe: doc("Informe oficial de Aprender 2025, pág. 11", "Aprender 2025, informe de resultados", "Secretaría de Educación de la Nación", GOB + "0307202618.45_inf.pdf#page=11", "Cuántos alumnos participaron en cada provincia"),
  universidades: doc("Ministerio de Economía, pág. 41", "Gasto Público Consolidado 2009-2022", "Ministerio de Economía de la Nación", GOB + "gasto_publico_consolidado_2009-2022.pdf#page=41", "Algunas provincias incluyen universidades en su presupuesto"),
  privadas: doc("Ley 26.206, artículo 65", "Ley de Educación Nacional 26.206", "Congreso de la Nación", "https://www.argentina.gob.ar/normativa/nacional/ley-26206-123542/texto", "El Estado aporta a los sueldos docentes de escuelas privadas"),
  zona: doc("Secretaría de Educación, págs. 28 y 31", "Informe indicativo del salario docente, diciembre de 2024", "Secretaría de Educación de la Nación", GOB + "2022/02/informe_indicativo_del_salario_docente_-_iv_trim_2024.pdf#page=28", "Los adicionales por zona en Chubut y Río Negro"),
  municipios: doc("Economía bonaerense, pág. 29", "Informe fiscal de los municipios bonaerenses 2015-2024", "Ministerio de Economía de la Provincia de Buenos Aires", "https://escuelamunicipal.economia.gba.gob.ar/wp-content/uploads/2025/11/INFORME-FISCAL-DE-LOS-MUNICIPIOS-BONAERENSES-2015-2024-1.pdf#page=29", "En qué gastan los municipios bonaerenses"),
  hospitales_caba: doc("Chequeado, con datos de Estadística porteña", "Hospitales porteños, pacientes bonaerenses", "Chequeado, con datos de la Dirección General de Estadística y Censos porteña", "https://chequeado.com/hilando-fino/hospitales-portenos-pacientes-bonaerenses/", "Pacientes bonaerenses en hospitales de CABA"),
  residencia: doc("DEIS", "Ficha de la tasa de mortalidad infantil", "Ministerio de Salud de la Nación, DEIS", SALUD + "tasa-de-mortalidad-infantil", "La tasa se cuenta por el lugar donde vive la madre"),
  victimizacion: doc("INDEC, págs. 43 a 45", "Encuesta Nacional de Victimización 2017", "INDEC", "https://www.indec.gob.ar/uploads/informesdeprensa/env_2017_02_18.pdf#page=43", "Cuántos delitos no se denuncian"),
  constitucion_caba: doc("Constitución porteña, artículo 7", "Constitución de la Ciudad Autónoma de Buenos Aires", "Ciudad Autónoma de Buenos Aires", GOB + "constitucion-caba.pdf#page=20", "La Ciudad es sucesora de la antigua Municipalidad"),
  cajas: doc("Chequeado", "Cómo funcionan los aportes nacionales a las cajas de jubilaciones provinciales", "Chequeado", "https://chequeado.com/el-explicador/milei-vs-gobernadores-como-funcionan-los-aportes-nacionales-a-las-cajas-de-jubilaciones-provinciales-que-el-gobierno-suspendio/", "Qué provincias pasaron su caja jubilatoria a la Nación"),
  mapa: doc("Instituto Geográfico Nacional", "Límites de las provincias", "Instituto Geográfico Nacional", "https://wms.ign.gob.ar/geoserver/ign/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=ign:provincia&outputFormat=application/json", "El dibujo del mapa"),
} satisfies Record<string, Fuente>;
export type DocumentoId = keyof typeof DOCUMENTOS;

export type FuenteId = ArchivoId | DocumentoId;
export const FUENTES: Record<FuenteId, Fuente> = { ...ARCHIVOS, ...DOCUMENTOS };
export const GASTO: FuenteId[] = ["serie_funcion", "serie_economica", "poblacion", "ipc"];
