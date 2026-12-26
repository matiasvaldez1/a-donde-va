import { useState } from "preact/hooks";
import { TEXTO_ESTADO, type Estado } from "../lib/tipos";
import { useAncho, useAnimados } from "./ganchos";

export interface Linea { sigla: string; nombre: string; trazo: number; valores: (number | null)[]; estados: Estado[] }
interface Props { anios: number[]; lineas: Linea[]; formato: (v: number) => string; eje: (v: number) => string; titulo: string; anio: number; alAnio: (a: number) => void }
const ALTO = 270;
const M = { izq: 46, der: 58, sup: 14, inf: 28 };

function pasoDe(max: number) {
  const bruto = max / 4;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) ?? 10 * pot;
}
/** Separa las etiquetas del final cuando las líneas terminan juntas. */
function separar(ys: number[], minimo: number) {
  const orden = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  orden.forEach((o, k) => { if (k) o.y = Math.max(o.y, orden[k - 1].y + minimo); });
  const sobra = (orden.at(-1)?.y ?? 0) - (ALTO - M.inf);
  if (sobra > 0) orden.forEach((o) => { o.y -= sobra; });
  const salida: number[] = [];
  orden.forEach((o) => { salida[o.i] = o.y; });
  return salida;
}

export default function Lineas({ anios, lineas, formato, eje, titulo, anio, alAnio }: Props) {
  const [ref, ancho] = useAncho();
  const [sobre, setSobre] = useState<number | null>(null);
  const planos = useAnimados(lineas.flatMap((l) => l.valores.map((v) => v ?? 0)));
  const max = Math.max(...lineas.flatMap((l) => l.valores.map((v) => v ?? 0)), 1e-6);
  const paso = pasoDe(max);
  const tope = Math.ceil(max / paso) * paso;
  const x = (i: number) => M.izq + (i * (ancho - M.izq - M.der)) / (anios.length - 1);
  const y = (v: number) => M.sup + (1 - Math.min(v, tope) / tope) * (ALTO - M.sup - M.inf);
  const val = (l: number, i: number) => (lineas[l].valores[i] === null ? null : planos[l * anios.length + i]);
  const ultimos = lineas.map((l) => l.valores.findLastIndex((v) => v !== null));
  const etiquetas = separar(lineas.map((_, l) => y(val(l, ultimos[l]) ?? 0)), 21);
  const marcado = sobre ?? anios.indexOf(anio);
  const cual = (e: PointerEvent) => {
    const px = e.clientX - (e.currentTarget as Element).getBoundingClientRect().left;
    return Math.max(0, Math.min(anios.length - 1, Math.round(((px - M.izq) / (ancho - M.izq - M.der)) * (anios.length - 1))));
  };
  return (
    <div class="grafico" ref={ref}>
      <svg viewBox={`0 0 ${ancho} ${ALTO}`} height={ALTO} role="img" aria-label={`${titulo}. La tabla de abajo tiene todos los valores.`}
        onPointerMove={(e) => setSobre(cual(e))} onPointerLeave={() => setSobre(null)} onClick={(e) => alAnio(anios[cual(e as unknown as PointerEvent)])}>
        {Array.from({ length: Math.round(tope / paso) + 1 }, (_, k) => k * paso).map((v) => (
          <g key={v}><line x1={M.izq} x2={ancho - M.der} y1={y(v)} y2={y(v)} stroke={v ? "var(--linea)" : "var(--eje)"} />
            <text x={M.izq - 8} y={y(v) + 4} text-anchor="end">{eje(v)}</text></g>
        ))}
        <line x1={x(marcado)} x2={x(marcado)} y1={M.sup} y2={ALTO - M.inf} stroke="var(--eje)" />
        {anios.map((a, i) => (ancho > 480 || i % 2 === 0) && (
          <text key={a} x={x(i)} y={ALTO - 7} text-anchor="middle" class={i === marcado ? "fuerte" : ""}>{a}</text>
        ))}
        {lineas.map((l, n) => {
          let d = "";
          anios.forEach((_, i) => { const v = val(n, i); if (v !== null) d += `${i && val(n, i - 1) !== null ? "L" : "M"}${x(i)},${y(v)}`; });
          return (
            <g key={l.sigla} class={`trazo t${l.trazo}`}>
              {lineas.length === 1 && <path class="area" d={`${d}L${x(ultimos[n])},${y(0)}L${x(l.valores.findIndex((v) => v !== null))},${y(0)}Z`} />}
              <path class="via" d={d} /><path class="centro" d={d} />
              {anios.map((_, i) => { const v = val(n, i); return v !== null && (
                <circle key={i} cx={x(i)} cy={y(v)} r={i === marcado ? 6 : 4} class={l.estados[i] === "informado" ? "punto" : "punto hueco"} />); })}
              <g transform={`translate(${x(ultimos[n]) + 10} ${etiquetas[n] - 10})`}><rect class="placa" width={12 + l.sigla.length * 8} height={20} rx={4} /><text class="placa-letra" x={6 + l.sigla.length * 4} y={14.5} text-anchor="middle">{l.sigla}</text></g>
            </g>
          );
        })}
      </svg>
      <div class="lectura" aria-hidden="true"><strong>{anios[marcado]}</strong>
        {lineas.map((l) => { const v = l.valores[marcado]; return (
          <span key={l.sigla}><i class={`placa-html t${l.trazo}`}>{l.sigla}</i>{v === null ? "Sin dato" : formato(v)}{v !== null && TEXTO_ESTADO[l.estados[marcado]] && <small> {TEXTO_ESTADO[l.estados[marcado]]}</small>}</span>); })}
      </div>
      <details><summary>Ver la tabla</summary><div class="desborde" tabIndex={0} role="region" aria-label={titulo}><table>
        <thead><tr><th>Año</th>{lineas.map((l) => <th class="n" key={l.sigla}>{l.nombre}</th>)}</tr></thead>
        <tbody>{anios.map((a, i) => <tr key={a}><th>{a}</th>{lineas.map((l) => <td class="n" key={l.sigla}>{l.valores[i] === null ? "Sin dato" : formato(l.valores[i]!)}{l.valores[i] !== null && TEXTO_ESTADO[l.estados[i]] && <small> {TEXTO_ESTADO[l.estados[i]]}</small>}</td>)}</tr>)}</tbody>
      </table></div></details>
    </div>
  );
}
