import { useEffect, useState } from "preact/hooks";
import { decimal, pesos } from "../lib/formato";
import { leerCruce, TEMAS, type Condicion, type Cruce, type TemaId } from "../lib/temas";
import type { Jurisdiccion } from "../lib/tipos";
import { Atencion, Elegir } from "./Controles";
import Dispersion from "./Dispersion";

interface Props { js: Jurisdiccion[]; cruces: Record<TemaId, Cruce[]>; condiciones: Condicion[]; base: string }
const CONDICIONES = [["agua_red", "Agua de red"], ["cloaca", "Cloacas"], ["internet", "Internet"]] as const;

export default function Resultados({ js, cruces, condiciones, base }: Props) {
  const [tid, setTid] = useState<TemaId>("educacion");
  const [j, setJ] = useState("cordoba");
  const [eje, setEje] = useState<"gasto" | "contexto">("gasto");
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const t = TEMAS.find((x) => x.id === q.get("t"));
    if (t) setTid(t.id);
    if (js.some((x) => x.id === q.get("j"))) setJ(q.get("j")!);
  }, []);
  const cambiar = (t: TemaId, p: string) => { setTid(t); setJ(p); history.replaceState(null, "", `?t=${t}&j=${p}`); };

  const tema = TEMAS.find((t) => t.id === tid)!;
  const filas = cruces[tid];
  const fila = filas.find((f) => f.j === j)!;
  const de = (id: string) => js.find((x) => x.id === id)!;
  const lectura = leerCruce(fila, tema);
  const grupo = (r: Cruce["rinde"]) => filas.filter((f) => f.rinde === r).map((f) => de(f.j)).sort((a, b) => a.corto.localeCompare(b.corto));
  const chips = (r: Cruce["rinde"]) => <ul class="leyenda izquierda">{grupo(r).map((x) => <li key={x.id}><button type="button" data-j={x.id} aria-pressed={x.id === j} onClick={() => cambiar(tid, x.id)}>{x.corto}</button></li>)}</ul>;
  const orden = [...filas].sort((a, b) => de(a.j).corto.localeCompare(de(b.j).corto));

  return (
    <>
      <section class="panel" aria-labelledby="cruce">
        <div class="barra-control">
          <fieldset class="pestanas"><legend class="oculto">Tema</legend>
            {TEMAS.map((t) => <label key={t.id}><input type="radio" name="tema" value={t.id} checked={t.id === tid} onChange={() => cambiar(t.id, j)} /><span>{t.nombre}</span></label>)}
          </fieldset>
          <Elegir js={js} valor={j} alCambiar={(p) => cambiar(tid, p)} etiqueta="Provincia" id="provincia" />
        </div>
        <div class="cruce">
          <div>
            <h2 id="cruce">{tema.nombre}: gasto y resultados</h2>
            <p class="suave">{tema.medida}</p>
            <Dispersion filas={filas} js={js} tema={tema} eje={eje} elegida={j} alElegir={(p) => cambiar(tid, p)} />
            <fieldset class="fichitas"><legend>Comparar los resultados con</legend>
              <label><input type="radio" name="eje" value="gasto" checked={eje === "gasto"} onChange={() => setEje("gasto")} /><span>Lo que gasta</span></label>
              <label><input type="radio" name="eje" value="contexto" checked={eje === "contexto"} onChange={() => setEje("contexto")} /><span>La situación social</span></label>
            </fieldset>
          </div>
          <div class="veredicto" aria-live="polite">
            <h3>{de(j).nombre}</h3>
            {lectura ? <>
              <p class={`sentencia ${fila.rinde === "mas" ? "buena" : fila.rinde === "menos" ? "mala" : ""}`}>{lectura.veredicto}</p>
              <dl>
                <div><dt>{lectura.gasto.texto} sus parecidas</dt><dd>{lectura.gasto.propio} <small>contra {lectura.gasto.otras} {tema.gasto}</small></dd></div>
                <div><dt>{lectura.resultado.texto} sus parecidas</dt><dd>{lectura.resultado.propio} <small>contra {lectura.resultado.otras} {tema.corta}</small></dd></div>
              </dl>
              <p class="chico"><strong>Sus parecidas:</strong> {fila.parecidas.map((p) => de(p).corto).join(", ")}. Son las cinco con una proporción más cercana de gente sin obra social ni prepaga ({decimal(fila.sinCobertura)}% en {de(j).corto}).</p>
            </> : <p><strong>Sin dato representativo.</strong> En Aprender 2025 participó el 23% de los alumnos de Neuquén, y la Secretaría de Educación no publicó sus resultados. <a href="https://argentinosporlaeducacion.org/informe/aprender-2025-resultados-de-6-grado-para-la-primaria-argentina/">Ver el informe</a></p>}
            <p><a href={`${base}/provincia/${j}/`}>Ver en qué gasta {de(j).corto}</a></p>
          </div>
        </div>
      </section>

      <section class="dos" aria-label="Quiénes rinden más y menos">
        <div class="panel" id="mas"><h2>Obtienen más sin gastar más</h2><p class="suave">Mejores resultados que sus parecidas, con un gasto igual o menor.</p>{chips("mas")}</div>
        <div class="panel" id="menos"><h2>Obtienen menos sin gastar menos</h2><p class="suave">Peores resultados que sus parecidas, con un gasto igual o mayor.</p>{chips("menos")}</div>
      </section>
      <section class="panel">
        <h2>En las demás no se puede afirmar</h2>
        <p>O gastan más y les va mejor, o gastan menos y les va peor, o la diferencia entra en el margen de error, o cambia según con cuántas se las compare.</p>
        <p class="aviso"><Atencion /><span><strong>Esto es una pista, no una sentencia.</strong> Muestra dónde conviene preguntar. No prueba que el gasto cause el resultado ni que un gobierno administre mejor.</span></p>
        <h3>Qué puede torcer la comparación en {tema.nombre.toLowerCase()}</h3>
        <ul class="cuidado">{tema.cuidado.map((c) => <li key={c}>{c}</li>)}</ul>
        <details><summary>Ver la tabla completa</summary><div class="desborde" tabIndex={0} role="region" aria-label={`Gasto y resultados en ${tema.nombre.toLowerCase()}`}><table>
          <thead><tr><th>Provincia</th><th class="n">Gasto {tema.gasto}</th><th class="n">Resultado</th><th class="n">Margen de error</th><th class="n">Sin cobertura médica</th></tr></thead>
          <tbody>{orden.map((f) => <tr key={f.j}><th>{de(f.j).corto}</th><td class="n">{pesos(f.gasto)}</td><td class="n">{f.resultado === null ? "Sin dato" : tema.valor(f.resultado)}</td><td class="n">{f.resultado === null ? "" : `±${decimal(f.margen)}`}</td><td class="n">{decimal(f.sinCobertura)}%</td></tr>)}</tbody>
        </table></div></details>
      </section>

      <section class="panel" aria-labelledby="condiciones">
        <h2 id="condiciones">Cómo se vive: agua, cloacas e internet</h2>
        <p class="suave">Viviendas que tienen cada servicio, según el Censo 2022. No lo cruzamos con el gasto porque depende de décadas de obras de la Nación, las provincias y los municipios.</p>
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
      </section>
    </>
  );
}
