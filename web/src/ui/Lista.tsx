import { cada100, millones, pesos } from "../lib/formato";
import type { Rubro } from "../lib/rubros";
import { TEXTO_ESTADO, type Paquete } from "../lib/tipos";

interface Props { p: Paquete; jid: string; i: number; rubros: Rubro[]; activo: string | null; resaltado: string | null; alResaltar: (r: string | null) => void; alElegir: (r: string) => void }

/** Leyenda y tabla de la torta a la vez. Es el control accesible para elegir un rubro. */
export default function Lista({ p, jid, i, rubros, activo, resaltado, alResaltar, alElegir }: Props) {
  const orden = rubros.map((r) => ({ r, s: p.series[r.id][jid] })).sort((a, b) => (b.s.cada100[i] ?? 0) - (a.s.cada100[i] ?? 0));
  return (
    <ul class="lista" onPointerLeave={() => alResaltar(null)}>
      {orden.map(({ r, s }) => {
        const abierto = activo === r.id;
        const v = s.cada100[i];
        return (
          <li key={r.id} class={`${abierto ? "abierto" : ""} ${resaltado === r.id ? "resaltado" : ""}`}>
            <button type="button" aria-pressed={abierto} data-rubro={r.id} onClick={() => alElegir(r.id)}
              onPointerEnter={(e) => e.pointerType === "mouse" && alResaltar(r.id)}>
              <i class="muestra" style={{ background: r.color }} />
              <span>{r.nombre}{TEXTO_ESTADO[s.estado[i]] && v !== null && <small> {TEXTO_ESTADO[s.estado[i]]}</small>}</span>
              <b class="valor">{v === null ? "Sin dato" : cada100(v)}</b>
            </button>
            {abierto && (
              <div class="detalle">
                <p>{r.ayuda}</p>
                {v !== null && <p>{s.habitante[i] !== null && <><strong>{pesos(s.habitante[i]!)}</strong> por habitante y </>}<strong>{millones(s.total[i]!)}</strong> en total, en {p.anios[i]}.</p>}
                {r.partes && v !== null && <ul>{r.partes.map((q) => <li key={q.id}><span>{q.nombre}</span><b class="valor">{cada100(p.series[q.id][jid].cada100[i]!)}</b></li>)}</ul>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
