import { useState } from "preact/hooks";
import { breve } from "../lib/formato";
import mapa from "../lib/mapa.json";
import type { Jurisdiccion } from "../lib/tipos";

interface Props { js: Jurisdiccion[]; valores: (number | null)[]; elegida: string; alElegir: (j: string) => void; formato: (v: number) => string; titulo: string }
const provincias = mapa.provincias as Record<string, { d: string; x: number; y: number }>;
const CABA = { x: 392, y: 372, r: 19 };
// Siglas corridas del centro geométrico donde la forma lo pide
const LUGAR: Record<string, [number, number]> = { salta: [186, 96], misiones: [446, 163], jujuy: [140, 40], neuquen: [57, 504] };
// En estas la sigla no entra: va al lado, con borde del color del fondo
const AFUERA: Record<string, [number, number]> = { "tierra-del-fuego": [212, 972], tucuman: [150, 157] };

/** Cinco grupos con la misma cantidad de provincias, para que Neuquén no aplaste al resto. */
export function cortes(valores: (number | null)[]) {
  const v = valores.filter((x): x is number => x !== null).sort((a, b) => a - b);
  return [1, 2, 3, 4].map((k) => v[Math.floor((k * v.length) / 5)]);
}

export default function Mapa({ js, valores, elegida, alElegir, formato, titulo }: Props) {
  const [sobre, setSobre] = useState<string | null>(null);
  const c = cortes(valores);
  const nivel = (v: number | null) => (v === null ? "sin" : String(c.filter((x) => v >= x).length));
  const vista = js.findIndex((j) => j.id === (sobre ?? elegida));
  const orden = js.map((j, i) => ({ j, v: valores[i] })).sort((a, b) => Number(a.j.id === elegida) - Number(b.j.id === elegida));
  const eventos = (id: string) => ({
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") setSobre(id); }, onClick: () => { setSobre(null); alElegir(id); }, "data-j": id,
  });
  return (
    <figure class="mapa">
      <svg viewBox="-6 -4 486 1012" role="img" aria-label={`Mapa de la Argentina. ${titulo}. Podés elegir la misma provincia en la lista.`} onPointerLeave={() => setSobre(null)}>
        <defs><pattern id="rayas" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="var(--panel)" /><rect width="3" height="8" fill="var(--eje)" /></pattern></defs>
        {orden.filter(({ j }) => j.id !== "caba").map(({ j, v }) => (
          <path key={j.id} d={provincias[j.id].d} class={`prov n${nivel(v)} ${j.id === elegida ? "elegida" : ""}`} {...eventos(j.id)} />
        ))}
        {js.map((j, i) => {
          if (j.id === "caba") return null;
          const afuera = AFUERA[j.id];
          const [x, y] = afuera ?? LUGAR[j.id] ?? [provincias[j.id].x, provincias[j.id].y];
          return <text key={j.id} x={x} y={y + 5} class={`sigla ${afuera ? "afuera" : `n${nivel(valores[i])}`}`}>{j.sigla}</text>;
        })}
        {js.map((j, i) => j.id === "caba" && (
          <g key="caba" {...eventos("caba")} class="caba">
            <line x1={provincias.caba.x} y1={provincias.caba.y} x2={CABA.x - 24} y2={CABA.y + 5} stroke="var(--tinta)" stroke-width="1.5" />
            <circle cx={CABA.x + 6} cy={CABA.y} r={29} class={`prov n${nivel(valores[i])} ${elegida === "caba" ? "elegida" : ""}`} />
            <text x={CABA.x + 6} y={CABA.y + 5} class={`sigla n${nivel(valores[i])}`}>CABA</text>
          </g>
        ))}
      </svg>
      {vista >= 0 && <p class="mapa-lectura" aria-hidden="true"><strong>{js[vista].corto}</strong><span>{titulo}</span><b>{valores[vista] === null ? "Sin dato" : formato(valores[vista]!)}</b></p>}
      <figcaption>
        <span class="escala" aria-hidden="true">{[0, 1, 2, 3, 4].map((k) => <i key={k} class={`n${k}`} />)}</span>
        <span class="cortes">{c.map((x) => <span key={x}>{breve(x)}</span>)}</span>
        <span>Pesos por habitante. Cada color reúne casi la misma cantidad de provincias.{valores.includes(null) && " Con rayas, sin dato."}</span>
      </figcaption>
    </figure>
  );
}
