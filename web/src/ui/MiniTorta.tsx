import { arc, pie } from "d3-shape";
import type { Rubro } from "../lib/rubros";

/** Torta fija para las tarjetas del inicio. Es decorativa: los valores están en el comparador. */
export default function MiniTorta({ rubros, valores, sigla }: { rubros: Rubro[]; valores: number[]; sigla: string }) {
  return (
    <svg viewBox="-102 -102 204 204" aria-hidden="true">
      {pie<number>().sort(null).padAngle(0.03)(valores).map((g, i) => g.value > 0.02 && (
        <path key={rubros[i].id} fill={rubros[i].color} d={arc<typeof g>().innerRadius(56).outerRadius(100)(g)!} />
      ))}
      <text y="11" text-anchor="middle">{sigla}</text>
    </svg>
  );
}
