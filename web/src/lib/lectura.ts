import { cada100, contraste, pesos } from "./formato";
import type { Grupo } from "./rubros";
import { totalDe } from "./rubros";
import type { Jurisdiccion, Paquete } from "./tipos";

/** Frases que resumen una comparación. Solo describen gasto: no dicen quién gestiona mejor. */
export function leerComparacion(p: Paquete<"habitante" | "cada100">, js: Jurisdiccion[], grupo: Grupo, i: number): string[] {
  const total = totalDe(grupo).id;
  const con = js.filter((j) => p.series[total][j.id].cada100[i] !== null);
  if (con.length < 2) return [];
  const frases: string[] = [];
  const h = (j: Jurisdiccion) => p.series[total][j.id].habitante[i];
  if (con.every((j) => h(j) !== null)) {
    const orden = [...con].sort((a, b) => h(b)! - h(a)!);
    const [mas, menos] = [orden[0], orden.at(-1)!];
    const medio = orden.slice(1, -1).map((j) => `${j.corto}, ${pesos(h(j)!)}`);
    frases.push(`${mas.corto} ${grupo.verbo} ${contraste(h(mas)!, h(menos)!)} ${menos.corto} por habitante: ${pesos(h(mas)!)} contra ${pesos(h(menos)!)}.${medio.length ? ` En el medio: ${medio.join("; ")}.` : ""}`);
  }
  let mayor = { dif: 0, texto: "" };
  for (const r of grupo.rubros) {
    const v = con.map((j) => ({ j, v: p.series[r.id][j.id].cada100[i]! })).sort((a, b) => b.v - a.v);
    const [a, b] = [v[0], v.at(-1)!];
    if (a.v - b.v > mayor.dif)
      mayor = { dif: a.v - b.v, texto: `Si miramos cómo reparte cada una $100, donde más se diferencian es en ${r.nombre.toLowerCase()}: ${cada100(a.v)} en ${a.j.corto} y ${cada100(b.v)} en ${b.j.corto}.${r.id === "seguridad_social" && b.v < 1 ? " Pesan poco o nada donde la caja pasó a la Nación." : ""}` };
  }
  if (mayor.texto) frases.push(mayor.texto);
  return frases;
}
