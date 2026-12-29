import type { Rubro } from "../lib/rubros";
import type { Jurisdiccion, Paquete } from "../lib/tipos";
import { useAncho, useAnimados } from "./ganchos";

export type Lugar = Jurisdiccion & { trazo: number };
interface Props { p: Paquete<"habitante" | "cada100">; js: Lugar[]; rubros: Rubro[]; i: number; medida: "habitante" | "cada100"; formato: (v: number) => string; activo: string | null; alElegir: (r: string) => void }

/** Una fila por rubro con las provincias sobre la misma escala: la distancia entre placas es la diferencia. */
export default function Puntos({ p, js, rubros, i, medida, formato, activo, alElegir }: Props) {
  const [ref, medido] = useAncho(900);
  const angosto = medido < 620;
  const ancho = angosto ? medido - 24 : medido - 24 - 200;
  const con = js.filter((j) => p.series[rubros[0].id][j.id][medida][i] !== null);
  const v = rubros.map((r) => con.map((j) => p.series[r.id][j.id][medida][i]!));
  const max = Math.max(...v.flat(), 1e-6);
  const xs = useAnimados(v.flat().map((x) => (Math.max(0, x) / max) * (ancho - 56) + 28));
  return (
    <div class="puntos" ref={ref}>
      {rubros.map((r, f) => {
        const x = con.map((_, k) => xs[f * con.length + k]);
        const fila = new Array<number>(con.length).fill(0);
        const orden = [...con.keys()].sort((a, b) => x[a] - x[b]);
        orden.forEach((k, n) => {
          const antes = orden.slice(0, n);
          while (antes.some((q) => fila[q] === fila[k] && Math.abs(x[q] - x[k]) < 52)) fila[k]++;
        });
        const alto = 40 + Math.max(0, ...fila) * 26;
        return (
          <button type="button" key={r.id} class="punto-fila" aria-pressed={activo === r.id} data-rubro={r.id} onClick={() => alElegir(r.id)}>
            <span class="punto-nombre"><i class="muestra" style={{ background: r.color }} />{r.nombre}</span>
            <svg width={ancho} height={alto} aria-hidden="true">
              <line x1={28} x2={ancho - 28} y1={20} y2={20} stroke="var(--linea)" stroke-width={2} />
              {con.length > 1 && <line x1={Math.min(...x)} x2={Math.max(...x)} y1={20} y2={20} stroke="var(--eje)" stroke-width={6} />}
              {con.map((j, k) => (
                <g key={j.id} class={`trazo t${j.trazo}`} transform={`translate(${x[k]} ${20 + fila[k] * 26})`}>
                  <rect class="placa" x={-24} y={-11} width={48} height={22} rx={5} /><text class="placa-letra" y={5} text-anchor="middle">{j.sigla}</text>
                </g>
              ))}
            </svg>
            <span class="punto-valores">{con.map((j, k) => <span key={j.id}><span class="oculto">{j.corto}: </span><i class={`placa-html t${j.trazo}`} aria-hidden="true">{j.sigla}</i>{formato(v[f][k])}</span>)}</span>
          </button>
        );
      })}
    </div>
  );
}
