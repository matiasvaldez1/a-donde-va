import { useState } from "preact/hooks";
import type { Jurisdiccion } from "../lib/tipos";
import { useAncho, useAnimados } from "./ganchos";

interface Props { js: Jurisdiccion[]; valores: (number | null)[]; propia: string; contra: string; alContra: (j: string) => void; formato: (v: number) => string; titulo: string }
const RADIO = 9;

/** Un punto por provincia sobre una misma escala: se ve dónde cae la propia sin armar un ranking. */
export default function Franja({ js, valores, propia, contra, alContra, formato, titulo }: Props) {
  const [ref, ancho] = useAncho();
  const [sobre, setSobre] = useState<string | null>(null);
  const con = js.map((j, i) => ({ j, v: valores[i] })).filter((d): d is { j: Jurisdiccion; v: number } => d.v !== null);
  const orden = con.map((d) => d.v).sort((a, b) => a - b);
  const medio = orden.length ? (orden[(orden.length - 1) >> 1] + orden[orden.length >> 1]) / 2 : 0;
  const max = Math.max(...orden, 1e-6);
  const x = (v: number) => 14 + (v / max) * (ancho - 28);
  const xs = useAnimados(con.map((d) => x(d.v)));
  const puestos: { x: number; fila: number }[] = [];
  const filas = new Map<string, number>();
  [...con.keys()].sort((a, b) => x(con[a].v) - x(con[b].v)).forEach((i) => {
    const px = x(con[i].v);
    let fila = 0;
    while (puestos.some((q) => q.fila === fila && Math.abs(q.x - px) < RADIO * 2 + 2)) fila = fila > 0 ? -fila : 1 - fila;
    puestos.push({ x: px, fila });
    filas.set(con[i].j.id, fila);
  });
  const extremo = Math.max(1, ...puestos.map((q) => Math.abs(q.fila)));
  const cy = extremo * (RADIO * 2 + 2) + RADIO + 6;
  const alto = cy * 2 + 24;
  const ver = con.find((d) => d.j.id === (sobre ?? contra));
  const clase = (id: string) => (id === propia ? "propia" : id === contra ? "contra" : id === sobre ? "sobre" : "");
  return (
    <div class="grafico franja" ref={ref}>
      <svg viewBox={`0 0 ${ancho} ${alto}`} height={alto} role="img" aria-label={`${titulo}. Cada punto es una provincia.`} onPointerLeave={() => setSobre(null)}>
        <line x1={14} x2={ancho - 14} y1={cy} y2={cy} stroke="var(--eje)" />
        <line x1={x(medio)} x2={x(medio)} y1={4} y2={cy * 2 - 4} stroke="var(--tinta-2)" stroke-dasharray="6 4" stroke-width={1.5} />
        <text x={x(medio)} y={cy * 2 + 12} text-anchor={medio / max > 0.7 ? "end" : medio / max < 0.3 ? "start" : "middle"}>Valor del medio: {formato(medio)}</text>
        {con.map((d, i) => ({ d, i })).sort((a, b) => Number(!!clase(a.d.j.id)) - Number(!!clase(b.d.j.id))).map(({ d, i }) => (
          <g key={d.j.id} class={`bolita ${clase(d.j.id)}`} data-j={d.j.id} transform={`translate(${xs[i]} ${cy + (filas.get(d.j.id) ?? 0) * (RADIO * 2 + 2)})`}
            onPointerEnter={() => setSobre(d.j.id)} onClick={() => alContra(d.j.id === propia ? contra : d.j.id)}>
            <circle r={14} fill="transparent" /><circle class="cuerpo" r={RADIO} />
          </g>
        ))}
      </svg>
      <p class="lectura" aria-live="polite">
        {con.filter((d) => d.j.id === propia).map((d) => <span key="p"><i class="placa-html t0">{d.j.sigla}</i>{formato(d.v)}</span>)}
        {ver && ver.j.id !== propia && <span><i class="placa-html t1">{ver.j.sigla}</i>{formato(ver.v)} <small>{ver.j.corto}</small></span>}
      </p>
    </div>
  );
}
