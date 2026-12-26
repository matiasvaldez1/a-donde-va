import { arc, pie } from "d3-shape";
import type { ComponentChildren } from "preact";
import type { Rubro } from "../lib/rubros";
import { useAnimados } from "./ganchos";

interface Props {
  rubros: Rubro[];
  valores: (number | null)[];
  activo: string | null;
  resaltado: string | null;
  alResaltar: (id: string | null) => void;
  alElegir: (id: string) => void;
  descripcion: string;
  children: ComponentChildren;
}
const R = 100;

/** Torta con los valores escritos en la lista vecina, que es la que se usa con teclado y lector de pantalla. */
export default function Torta({ rubros, valores, activo, resaltado, alResaltar, alElegir, descripcion, children }: Props) {
  const vacia = valores.some((v) => v === null);
  const v = useAnimados(valores.map((x) => Math.max(0, x ?? 0)));
  const foco = resaltado ?? activo;
  const porciones = pie<number>().sort(null).padAngle(0.018)(v);
  return (
    <div class="torta">
      <svg viewBox="-108 -108 216 216" role="img" aria-label={descripcion} onPointerLeave={() => alResaltar(null)}>
        {vacia ? <circle r={81} fill="none" stroke="var(--linea)" stroke-width={38} />
          : porciones.map((g, i) => {
            const r = rubros[i];
            if (g.value <= 0.02) return null;
            const d = arc<typeof g>().innerRadius(62).outerRadius(foco === r.id ? R + 6 : R).cornerRadius(3)(g)!;
            return <path key={r.id} d={d} fill={r.color} opacity={foco && foco !== r.id ? 0.28 : 1} data-rubro={r.id}
              onPointerEnter={(e) => e.pointerType === "mouse" && alResaltar(r.id)} onClick={() => alElegir(r.id)} />;
          })}
      </svg>
      <div class="torta-centro">{children}</div>
    </div>
  );
}
