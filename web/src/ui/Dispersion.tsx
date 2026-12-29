import { useState } from "preact/hooks";
import type { Cruce, Tema } from "../lib/temas";
import type { Jurisdiccion } from "../lib/tipos";
import { useAncho, useAnimados } from "./ganchos";

interface Props { filas: Cruce[]; js: Jurisdiccion[]; tema: Tema; eje: "gasto" | "contexto"; elegida: string; alElegir: (j: string) => void }
const M = { izq: 44, der: 20, sup: 30, inf: 44 };
const paso = (max: number, n: number) => {
  const pot = 10 ** Math.floor(Math.log10(max / n));
  return [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= max / n)!;
};

/** Cada punto es una provincia. Arriba siempre es mejor: en las tasas de muertes el eje va invertido. */
export default function Dispersion({ filas, js, tema, eje, elegida, alElegir }: Props) {
  const [ref, ancho] = useAncho(700);
  const [sobre, setSobre] = useState<string | null>(null);
  const alto = ancho < 520 ? 400 : 470;
  const con = filas.filter((f) => f.resultado !== null);
  const gx = (f: Cruce) => (eje === "gasto" ? f.gasto : f.sinCobertura);
  const maxX = Math.max(...con.map(gx)) * 1.06;
  const rs = con.map((f) => f.resultado!);
  const pasoY = paso(Math.max(...rs) - (tema.masEsMejor ? Math.min(...rs) : 0), 4);
  const minY = tema.masEsMejor ? Math.floor(Math.min(...rs) / pasoY) * pasoY : 0;
  const maxY = Math.ceil(Math.max(...rs) / pasoY) * pasoY;
  const x = (v: number) => M.izq + (v / maxX) * (ancho - M.izq - M.der);
  const y = (v: number) => { const k = (v - minY) / (maxY - minY); return M.sup + (tema.masEsMejor ? 1 - k : k) * (alto - M.sup - M.inf); };
  const pos = useAnimados(con.flatMap((f) => [x(gx(f)), y(f.resultado!)]));
  const yo = con.find((f) => f.j === elegida);
  const de = new Map(js.map((j) => [j.id, j]));
  const clase = (j: string) => (j === elegida ? "propia" : yo?.parecidas.includes(j) ? "par" : "");
  const pasoX = paso(maxX, ancho < 520 ? 3 : 5);
  const marcasX = Array.from({ length: Math.floor(maxX / pasoX) + 1 }, (_, k) => k * pasoX);
  const cortoX = (v: number) => (eje === "contexto" ? `${v}%` : v === 0 ? "$0" : v >= 1e6 ? `$${(v / 1e6).toLocaleString("es-AR")} mill.` : `$${(v / 1e3).toLocaleString("es-AR")} mil`);

  // Sigla al costado que quede libre; la elegida y sus parecidas tienen prioridad
  const puestas: { x: number; y: number; w: number }[] = [];
  const etiquetas = con.map((f, i) => ({ f, i })).sort((a, b) => peso(b.f.j) - peso(a.f.j)).flatMap(({ f, i }) => {
    const w = de.get(f.j)!.sigla.length * 8.5;
    const [px, py] = [pos[2 * i], pos[2 * i + 1]];
    for (const [dx, dy] of [[0, -14], [0, 23], [w / 2 + 12, 4], [-w / 2 - 12, 4]]) {
      const c = { x: px + dx, y: py + dy, w };
      const choca = puestas.some((q) => Math.abs(q.x - c.x) < (q.w + w) / 2 + 2 && Math.abs(q.y - c.y) < 13)
        || con.some((_, k) => k !== i && Math.abs(pos[2 * k] - c.x) < w / 2 + 7 && Math.abs(pos[2 * k + 1] - (c.y - 4)) < 12);
      if (!choca) { puestas.push(c); return [{ f, ...c }]; }
    }
    if (!peso(f.j)) return [];
    const c = { x: px, y: py - 14, w };
    puestas.push(c);
    return [{ f, ...c }];
  });
  function peso(j: string) { return j === elegida ? 3 : j === sobre ? 2 : clase(j) ? 1 : 0; }

  const ver = con.find((f) => f.j === sobre) ?? yo;
  return (
    <div class="grafico dispersion" ref={ref}>
      <svg viewBox={`0 0 ${ancho} ${alto}`} height={alto} role="img" aria-label={`${tema.nombre}: cada punto es una provincia. La tabla de abajo tiene todos los valores.`} onPointerLeave={() => setSobre(null)}>
        {Array.from({ length: Math.round((maxY - minY) / pasoY) + 1 }, (_, k) => minY + k * pasoY).map((v) => (
          <g key={v}><line x1={M.izq} x2={ancho - M.der} y1={y(v)} y2={y(v)} stroke="var(--linea)" /><text x={M.izq - 8} y={y(v) + 4} text-anchor="end">{tema.masEsMejor ? `${v}%` : v}</text></g>
        ))}
        {marcasX.map((v) => <text key={v} x={x(v)} y={alto - 24} text-anchor={v ? "middle" : "start"}>{cortoX(v)}</text>)}
        <text x={ancho - M.der} y={alto - 5} text-anchor="end" class="fuerte">{eje === "gasto" ? `Gasta más ${tema.gasto}` : "Más gente sin cobertura médica"} <tspan class="flecha">→</tspan></text>
        <text x={M.izq} y={14} class="fuerte">↑ Mejores resultados</text>
        {yo && eje === "gasto" && <g class="cruz">
          <line x1={x(yo.gastoParecidas)} x2={x(yo.gastoParecidas)} y1={M.sup} y2={alto - M.inf} />
          <line x1={M.izq} x2={ancho - M.der} y1={y(yo.resultadoParecidas)} y2={y(yo.resultadoParecidas)} />
        </g>}
        {yo && yo.margen > 0 && <line class="bigote" x1={x(gx(yo))} x2={x(gx(yo))} y1={y(Math.max(minY, yo.resultado! - yo.margen))} y2={y(Math.min(maxY, yo.resultado! + yo.margen))} />}
        {con.map((f, i) => ({ f, i })).sort((a, b) => peso(a.f.j) - peso(b.f.j)).map(({ f, i }) => (
          <g key={f.j} class={`provincia ${clase(f.j)} ${f.j === sobre ? "sobre" : ""}`} data-j={f.j} transform={`translate(${pos[2 * i]} ${pos[2 * i + 1]})`}
            onPointerEnter={(e) => e.pointerType === "mouse" && setSobre(f.j)} onClick={() => alElegir(f.j)}>
            <circle r={15} fill="transparent" /><circle class="cuerpo" r={f.j === elegida ? 10 : 7} />
          </g>
        ))}
        {etiquetas.map((e) => <text key={e.f.j} x={e.x} y={e.y} text-anchor="middle" class={`rotulo ${clase(e.f.j)}`}>{de.get(e.f.j)!.sigla}</text>)}
      </svg>
      <ul class="claves">
        <li><svg viewBox="0 0 20 20" width="20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="var(--t0)" /></svg>{de.get(elegida)!.corto}</li>
        {yo && <li><svg viewBox="0 0 20 20" width="20" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="var(--panel)" stroke="var(--tinta)" stroke-width="3" /></svg>Sus cinco parecidas</li>}
        {yo && eje === "gasto" && <li><svg viewBox="0 0 20 20" width="20" aria-hidden="true"><path d="M0 10h20" stroke="var(--tinta-2)" stroke-width="2" stroke-dasharray="5 3" /></svg>Valor del medio de esas cinco</li>}
        {yo && <li><svg viewBox="0 0 20 20" width="20" aria-hidden="true"><path d="M10 0v20" stroke="var(--t0)" stroke-width="3" opacity=".55" /></svg>Margen: una diferencia menor no cuenta</li>}
      </ul>
      {ver && <p class="lectura" aria-hidden="true"><span><i class={`placa-html ${ver.j === elegida ? "t0" : "t2"}`}>{de.get(ver.j)!.sigla}</i>{tema.valor(ver.resultado!)} <small>{tema.corta}</small></span>
        <span>{ver.gasto.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).replace(/\s/g, "")} <small>{tema.gasto}</small></span></p>}
    </div>
  );
}
