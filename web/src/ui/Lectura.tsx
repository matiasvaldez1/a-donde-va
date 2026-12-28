import { decimal, pesos } from "../lib/formato";
import { leerCruce, type Condicion, type Cruce, type Tema } from "../lib/temas";
import type { Jurisdiccion } from "../lib/tipos";
import { Segun } from "./Fuente";

const CONDICIONES = [["agua_red", "Agua de red"], ["cloaca", "Cloacas"], ["internet", "Internet"]] as const;

export function Lectura({ fila, tema }: { fila: Cruce; tema: Tema }) {
  const lectura = leerCruce(fila, tema);
  if (!lectura) return <p><strong>Sin dato representativo.</strong> En Aprender 2025 participó el 23,2% de los alumnos de Neuquén. El informe oficial aclara que no alcanza para sacar conclusiones sobre la provincia. <Segun id="aprender_informe" /></p>;
  return (
    <>
      <p class={`sentencia ${fila.rinde === "mas" ? "buena" : fila.rinde === "menos" ? "mala" : ""}`}>{lectura.veredicto}</p>
      <p class="chico">{lectura.explica}</p>
      <dl>
        <div><dt>{lectura.gasto.texto} sus parecidas</dt><dd>{lectura.gasto.propio} <small>{tema.gasto}</small></dd><dd class="medio">Valor del medio de las cinco: {lectura.gasto.otras}</dd></div>
        <div><dt>{lectura.resultado.texto} sus parecidas</dt><dd>{lectura.resultado.propio} <small>{tema.corta}</small></dd><dd class="medio">Valor del medio de las cinco: {lectura.resultado.otras}</dd></div>
      </dl>
    </>
  );
}

export function Parecidas({ fila, filas, tema, js }: { fila: Cruce; filas: Cruce[]; tema: Tema; js: Jurisdiccion[] }) {
  const corto = (id: string) => js.find((x) => x.id === id)!.corto;
  const grupo = [fila, ...fila.parecidas.map((id) => filas.find((f) => f.j === id)!)].sort((a, b) => a.gasto - b.gasto);
  return (
    <>
      <p class="chico"><strong>Sus parecidas:</strong> {fila.parecidas.map(corto).join(", ")}. Son las cinco con una proporción más cercana de gente sin obra social ni prepaga ({decimal(fila.sinCobertura)}% en {corto(fila.j)}).</p>
      <details class="chico una-por-una"><summary>Verlas una por una</summary>
        <table>
          <thead><tr><th>De menor a mayor gasto</th><th class="n">Gasto</th><th class="n">Resultado</th></tr></thead>
          <tbody>{grupo.map((f) => <tr key={f.j} class={f === fila ? "esta" : undefined}><th>{corto(f.j)}</th><td class="n">{pesos(f.gasto)}</td><td class="n">{tema.valor(f.resultado!)}</td></tr>)}</tbody>
        </table>
        <p>Gasto {tema.gasto}. Resultado: {tema.corta}. El valor del medio resume a las cinco, pero entre ellas puede haber mucha diferencia.</p>
      </details>
    </>
  );
}

export function Anillos({ condiciones, j }: { condiciones: Condicion[]; j: string }) {
  return (
    <div class="anillos">
      {CONDICIONES.map(([c, nombre]) => {
        const v = condiciones.find((x) => x.j === j)![c];
        const otras = condiciones.map((x) => x[c]).sort((a, b) => a - b);
        return (
          <figure key={c}>
            <div class="torta"><svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r={48} fill="none" stroke="var(--linea)" stroke-width={16} />
              <circle r={48} fill="none" stroke="var(--t0)" stroke-width={16} pathLength={100} stroke-dasharray={`${v} 100`} transform="rotate(-90)" class="anillo" /></svg>
              <div class="torta-centro"><b>{decimal(v)}%</b></div></div>
            <figcaption><strong>{nombre}</strong><span>Entre provincias va de {decimal(otras[0])}% a {decimal(otras.at(-1)!)}%</span></figcaption>
          </figure>
        );
      })}
    </div>
  );
}
