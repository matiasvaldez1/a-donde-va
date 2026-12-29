import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ARCHIVOS, type ArchivoId } from "./fuentes";
import { RUBROS, SERIES } from "./rubros";
import type { Condicion, Cruce, TemaId } from "./temas";
import type { Aviso, Estado, Frente, Jurisdiccion, Medida, Paquete, Serie } from "./tipos";

const CARPETA = resolve(process.cwd(), "../datos");
export const leerCsv = (nombre: string) => readFileSync(`${CARPETA}/procesados/${nombre}`, "utf8");

/** Admite campos entre comillas, que es lo único especial que escribe el módulo csv de Python. */
function filas(nombre: string): Record<string, string>[] {
  const [cab, ...resto] = leerCsv(nombre).trimEnd().split("\n").map((linea) =>
    [...linea.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replaceAll('""', '"') ?? m[2]),
  );
  return resto.map((f) => Object.fromEntries(cab.map((c, i) => [c, f[i]])));
}

/** Copia guardada de cada archivo oficial. Corta la compilación si un enlace del sitio no es el del archivo que se usó. */
export const copias: Record<ArchivoId, { archivo: string; url: string; descargado: string }> = JSON.parse(readFileSync(`${CARPETA}/crudos/manifiesto.json`, "utf8"));
for (const [id, f] of Object.entries(ARCHIVOS)) {
  if (copias[id as ArchivoId]?.url.replace("&download=1", "") !== f.url) throw new Error(`El enlace de ${id} no coincide con el manifiesto`);
}
/** Hoja y celda de cada monto en la planilla oficial. */
export const celdas = new Map(filas("montos.csv").map((m) => [`${m.planilla}/${m.concepto}/${m.jurisdiccion}/${m.anio}`,
  { monto: m.monto_millones === "" ? null : Number(m.monto_millones), fuente: m.fuente as "serie_funcion" | "serie_economica", hoja: m.hoja, celda: m.celda }]));
export const paginaPoblacion = new Map(filas("poblacion.csv").map((p) => [p.jurisdiccion, p.pagina_pdf]));

const SIGLAS: Record<string, string> = {
  caba: "CABA", "buenos-aires": "BA", catamarca: "CAT", cordoba: "CBA", corrientes: "COR", chaco: "CHA", chubut: "CHU",
  "entre-rios": "ER", formosa: "FSA", jujuy: "JUJ", "la-pampa": "LP", "la-rioja": "LR", mendoza: "MZA", misiones: "MIS",
  neuquen: "NQN", "rio-negro": "RN", salta: "SAL", "san-juan": "SJ", "san-luis": "SL", "santa-cruz": "SC",
  "santa-fe": "SF", "santiago-del-estero": "SGO", tucuman: "TUC", "tierra-del-fuego": "TDF",
};
export const jurisdicciones: Jurisdiccion[] = filas("jurisdicciones.csv").map((j) => ({
  id: j.id,
  nombre: j.id === "buenos-aires" ? "Provincia de Buenos Aires" : j.nombre,
  sigla: SIGLAS[j.id],
  corto: j.id === "caba" ? "CABA" : j.id === "buenos-aires" ? "Prov. de Buenos Aires" : j.nombre,
}));

const indicadores = filas("indicadores.csv");
export const anios = [...new Set(indicadores.map((r) => Number(r.anio)))].sort();
export const avisos: Aviso[] = filas("avisos.csv").map((a) => ({
  jurisdiccion: a.jurisdiccion, anio: Number(a.anio), planilla: a.planilla, efecto: a.efecto, cita: a.cita, url: a.url,
}));
export const poblacion = new Map(filas("poblacion.csv").map((p) => [`${p.jurisdiccion}/${p.anio}`, Number(p.poblacion)]));
export const deflactor = filas("deflactor.csv");
export const cambios: { fecha: string; texto: string }[] = JSON.parse(readFileSync(`${CARPETA}/cambios.json`, "utf8"));

const COLUMNAS: Record<Medida, string> = {
  habitante: "por_habitante", cada100: "de_cada_100", total: "monto_millones", real: "real_millones",
};
const GRAVEDAD: Estado[] = ["informado", "indeterminado", "estimado", "faltante"];
const indice = new Map(indicadores.map((r) => [`${r.planilla}/${r.concepto}/${r.jurisdiccion}/${r.anio}`, r]));

function serie(planilla: string, conceptos: string[], jid: string): Serie {
  const s: Serie = { habitante: [], cada100: [], total: [], real: [], estado: [] };
  for (const anio of anios) {
    const partes = conceptos.map((c) => {
      const fila = indice.get(`${planilla}/${c}/${jid}/${anio}`);
      if (!fila) throw new Error(`Sin fila para ${planilla}/${c}/${jid}/${anio}`);
      return fila;
    });
    for (const [medida, columna] of Object.entries(COLUMNAS) as [Medida, string][]) {
      s[medida].push(partes.some((p) => p[columna] === "") ? null : partes.reduce((t, p) => t + Number(p[columna]), 0));
    }
    s.estado.push(partes.map((p) => p.estado as Estado).sort((a, b) => GRAVEDAD.indexOf(b) - GRAVEDAD.indexOf(a))[0]);
  }
  return s;
}

export const series: Paquete["series"] = Object.fromEntries(
  SERIES.map((r) => [r.id, Object.fromEntries(jurisdicciones.map((j) => [j.id, serie(r.planilla, r.conceptos, j.id)]))]),
);

const redondo = (v: number | null, d: number) => (v === null ? null : Number(v.toFixed(d)));
interface Recorte { jids?: string[]; rubros?: string[]; anios?: number[] }
/** Datos para el navegador. Con un recorte, solo lo que hace falta para el primer dibujo. */
export function paquete({ jids, rubros, anios: soloAnios = anios }: Recorte = {}): Paquete {
  const pos = soloAnios.map((a) => anios.indexOf(a));
  const cortar = <T, U>(v: T[], f: (x: T) => U) => pos.map((i) => f(v[i]));
  return {
    anios: soloAnios,
    jurisdicciones: [...jurisdicciones].sort((a, b) => a.id.localeCompare(b.id)),
    avisos: avisos.filter((a) => (!jids || jids.includes(a.jurisdiccion)) && soloAnios.includes(a.anio)),
    series: Object.fromEntries(Object.entries(series).filter(([r]) => !rubros || rubros.includes(r)).map(([r, porJ]) => [r, Object.fromEntries(
      Object.entries(porJ).filter(([j]) => !jids || jids.includes(j)).map(([j, s]) => [j, {
        habitante: cortar(s.habitante, (v) => v), estado: cortar(s.estado, (v) => v),
        cada100: cortar(s.cada100, (v) => redondo(v, 2)), total: cortar(s.total, (v) => redondo(v, 1)), real: cortar(s.real, (v) => redondo(v, 1)),
      }]),
    )])),
  };
}

export const frente = (): Frente => Object.fromEntries(RUBROS.map((r) => [r.id, Object.fromEntries(
  Object.entries(series[r.id]).map(([j, s]) => [j, anios.map((a, i) => (poblacion.has(`${j}/${a}`) ? s.habitante[i] : redondo(s.cada100[i], 2)))]),
)]));

/** El paquete con solo algunos campos de cada serie. */
export function liviano<C extends keyof Serie>(p: Paquete, campos: C[]): Paquete<C> {
  const elegir = (s: Serie) => Object.fromEntries(campos.map((c) => [c, s[c]])) as Pick<Serie, C>;
  return { ...p, series: Object.fromEntries(Object.entries(p.series).map(([r, porJ]) => [r, Object.fromEntries(Object.entries(porJ).map(([j, s]) => [j, elegir(s)]))])) };
}

/** Posición del último año con datos de gasto. */
export function ultimoAnio(jid: string) {
  const v = series.total[jid].total;
  return v.findLastIndex((x) => x !== null);
}

const lista = filas("cruces.csv").map((r): Cruce & { tema: TemaId } => ({
  tema: r.tema as TemaId, j: r.jurisdiccion, gasto: Number(r.gasto), resultado: r.resultado === "" ? null : Number(r.resultado),
  margen: Number(r.margen), sinCobertura: Number(r.sin_cobertura), parecidas: r.parecidas ? r.parecidas.split(" ") : [],
  gastoParecidas: Number(r.gasto_parecidas), resultadoParecidas: Number(r.resultado_parecidas),
  gasta: Number(r.gasta), obtiene: Number(r.obtiene), rinde: r.rinde as Cruce["rinde"],
}));
const delTema = (t: TemaId): Cruce[] => lista.filter((c) => c.tema === t).map(({ tema, ...c }) => c);
export const cruces: Record<TemaId, Cruce[]> = { educacion: delTema("educacion"), salud: delTema("salud"), seguridad: delTema("seguridad") };
/** Suma de los 135 municipios bonaerenses. Va aparte: no se suma al gasto de la provincia. */
export const municipiosBa = filas("municipios_buenos_aires.csv").map((r) => ({ concepto: r.concepto, anio: Number(r.anio), monto: Number(r.monto_millones), cada100: Number(r.de_cada_100) }));
export const condiciones: Condicion[] = filas("condiciones.csv").map((r) => ({ j: r.jurisdiccion, agua_red: Number(r.agua_red), cloaca: Number(r.cloaca), internet: Number(r.internet) }));
