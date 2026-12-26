import { FUENTES, type DocumentoId, type FuenteId } from "../lib/fuentes";

export interface Dicho { texto: string; fuente?: DocumentoId | "matricula" }

/** Pie de un gráfico: los archivos oficiales de los que sale. */
export function Fuente({ ids, propio = false }: { ids: FuenteId[]; propio?: boolean }) {
  return (
    <p class="fuente">{ids.length > 1 ? "Fuentes" : "Fuente"}: {ids.map((id, i) => <span key={id}>{i > 0 && "; "}<a href={FUENTES[id].url}>{FUENTES[id].corto}</a></span>)}.{propio && " Las cuentas son nuestras."}</p>
  );
}

/** Enlace entre paréntesis para una afirmación. */
export const Segun = ({ id }: { id: FuenteId }) => <a class="segun" href={FUENTES[id].url}>{FUENTES[id].corto}</a>;

export const Dichos = ({ lista }: { lista: Dicho[] }) => (
  <ul class="cuidado">{lista.map((d) => <li key={d.texto}>{d.texto}{d.fuente && <> <Segun id={d.fuente} /></>}</li>)}</ul>
);
