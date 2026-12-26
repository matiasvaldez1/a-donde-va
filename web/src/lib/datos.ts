import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { RUBROS } from "./rubros";
import type { Aviso, Estado, Jurisdiccion, Medida, Paquete, Serie } from "./tipos";

const CARPETA = resolve(process.cwd(), "../datos");
export const leerCsv = (nombre: string) => readFileSync(`${CARPETA}/procesados/${nombre}`, "utf8");

/** Admite campos entre comillas, que es lo único especial que escribe el módulo csv de Python. */
function filas(nombre: string): Record<string, string>[] {
  const [cab, ...resto] = leerCsv(nombre).trimEnd().split("\n").map((linea) =>
    [...linea.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replaceAll('""', '"') ?? m[2]),
  );
  return resto.map((f) => Object.fromEntries(cab.map((c, i) => [c, f[i]])));
}

export const jurisdicciones: Jurisdiccion[] = filas("jurisdicciones.csv").map((j) => ({
  id: j.id,
  nombre: j.id === "buenos-aires" ? "Provincia de Buenos Aires" : j.nombre,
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
  RUBROS.map((r) => [r.id, Object.fromEntries(jurisdicciones.map((j) => [j.id, serie(r.planilla, r.conceptos, j.id)]))]),
);

const redondo = (v: number | null, d: number) => (v === null ? null : Number(v.toFixed(d)));
export const paquete = (): Paquete => ({
  anios,
  jurisdicciones,
  avisos,
  series: Object.fromEntries(Object.entries(series).map(([r, porJ]) => [r, Object.fromEntries(
    Object.entries(porJ).map(([j, s]) => [j, {
      habitante: s.habitante, estado: s.estado,
      cada100: s.cada100.map((v) => redondo(v, 2)), total: s.total.map((v) => redondo(v, 1)), real: s.real.map((v) => redondo(v, 1)),
    }]),
  )])),
});

/** Posición del último año con datos de gasto. */
export function ultimoAnio(jid: string) {
  const v = series.total[jid].total;
  return v.findLastIndex((x) => x !== null);
}
