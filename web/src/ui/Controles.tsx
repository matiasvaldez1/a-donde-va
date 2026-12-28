import { useEffect, useState } from "preact/hooks";
import { GRUPOS } from "../lib/rubros";
import type { Aviso, Jurisdiccion } from "../lib/tipos";

export function Pestanas({ valor, alCambiar }: { valor: string; alCambiar: (g: string) => void }) {
  return (
    <fieldset class="pestanas">
      <legend class="oculto">Qué querés ver</legend>
      {GRUPOS.map((g) => (
        <label key={g.id}><input type="radio" name="grupo" value={g.id} checked={g.id === valor} onChange={() => alCambiar(g.id)} /><span>{g.corto}</span></label>
      ))}
    </fieldset>
  );
}

/** En el celular, dos gráficos comparten lugar. En pantallas grandes se ven los dos y esto no aparece. */
export function Vistas({ frente, valor, alCambiar }: { frente: string; valor: string; alCambiar: (v: string) => void }) {
  return (
    <fieldset class="pestanas solo-celular">
      <legend class="oculto">Qué gráfico ver</legend>
      {[["frente", frente], ["evolucion", "Año por año"]].map(([v, t]) => (
        <label key={v}><input type="radio" name="vista" value={v} checked={v === valor} onChange={() => alCambiar(v)} /><span>{t}</span></label>
      ))}
    </fieldset>
  );
}

export function Anio({ anios, valor, alCambiar }: { anios: number[]; valor: number; alCambiar: (a: number) => void }) {
  const [anda, setAnda] = useState(false);
  const ultimo = anios.at(-1)!;
  useEffect(() => {
    if (!anda) return;
    if (valor >= ultimo) return setAnda(false);
    const t = setTimeout(() => alCambiar(valor + 1), 900);
    return () => clearTimeout(t);
  }, [anda, valor]);
  const tocar = () => {
    if (!anda && valor >= ultimo) alCambiar(anios[0]);
    setAnda(!anda);
  };
  return (
    <div class="anio">
      <button type="button" class="redondo" onClick={tocar} aria-label={anda ? "Pausar" : `Ver pasar los años desde ${anios[0]}`}>
        <svg viewBox="0 0 20 20" width="18" aria-hidden="true">{anda ? <path d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z" /> : <path d="M6 3.5v13l10.5-6.5z" />}</svg>
      </button>
      <label><span class="oculto">Año</span>
        <input id="anio" type="range" min={anios[0]} max={ultimo} step={1} value={valor} style={{ "--v": `${(100 * (valor - anios[0])) / (ultimo - anios[0])}%` }}
          onInput={(e) => { setAnda(false); alCambiar(Number(e.currentTarget.value)); }} />
      </label>
      <output for="anio">{valor}</output>
    </div>
  );
}

export function Elegir({ js, valor, alCambiar, etiqueta, id, vacio, usadas = [], placa }: {
  js: Jurisdiccion[]; valor: string; alCambiar: (j: string) => void; etiqueta: string; id: string; vacio?: string; usadas?: string[]; placa?: string;
}) {
  return (
    <label class="elegir"><span>{placa && <i class={`placa-html ${placa}`} aria-hidden="true">{js.find((j) => j.id === valor)?.sigla}</i>}{etiqueta}</span>
      <select id={id} value={valor} onChange={(e) => alCambiar(e.currentTarget.value)}>
        {vacio && <option value="">{vacio}</option>}
        {js.map((j) => <option key={j.id} value={j.id} disabled={j.id !== valor && usadas.includes(j.id)}>{placa || vacio ? j.corto : j.nombre}</option>)}
      </select>
    </label>
  );
}

export const Atencion = () => (
  <svg class="atencion" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    <rect x="5.5" y="5.5" width="21" height="21" rx="3" transform="rotate(45 16 16)" /><path d="M16 9.5v8M16 21v2.2" />
  </svg>
);

export function Citas({ avisos, js }: { avisos: Aviso[]; js: Jurisdiccion[] }) {
  const unicas = [...new Map(avisos.map((a) => [a.jurisdiccion + a.cita, a])).values()];
  if (!unicas.length) return null;
  return (
    <details class="citas">
      <summary>Qué advierte la fuente oficial sobre estos datos</summary>
      {unicas.map((a) => (
        <p key={a.jurisdiccion + a.cita}>{js.length > 1 && <strong>{js.find((j) => j.id === a.jurisdiccion)?.corto}: </strong>}«{a.cita}» <a href={a.url}>Ver planilla</a></p>
      ))}
    </details>
  );
}
