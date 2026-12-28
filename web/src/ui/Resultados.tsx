import { useEffect, useState } from "preact/hooks";
import { decimal, pesos } from "../lib/formato";
import { TEMAS, type Condicion, type Cruce, type TemaId } from "../lib/temas";
import type { Jurisdiccion } from "../lib/tipos";
import { Atencion, Elegir } from "./Controles";
import Dispersion from "./Dispersion";
import { Dichos, Fuente } from "./Fuente";
import { recordada, recordar } from "./ganchos";
import { Anillos, Lectura, Parecidas } from "./Lectura";

interface Props { js: Jurisdiccion[]; cruces: Record<TemaId, Cruce[]>; condiciones: Condicion[]; base: string }

export default function Resultados({ js, cruces, condiciones, base }: Props) {
  const [tid, setTid] = useState<TemaId>("educacion");
  const [j, setJ] = useState("cordoba");
  const [eje, setEje] = useState<"gasto" | "contexto">("gasto");
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const t = TEMAS.find((x) => x.id === q.get("t"));
    if (t) setTid(t.id);
    const pedida = js.find((x) => x.id === q.get("j"))?.id ?? recordada(js);
    if (pedida) setJ(pedida);
  }, []);
  const cambiar = (t: TemaId, p: string) => { setTid(t); setJ(p); if (p !== j) recordar(p); history.replaceState(null, "", `?t=${t}&j=${p}`); };

  const tema = TEMAS.find((t) => t.id === tid)!;
  const filas = cruces[tid];
  const fila = filas.find((f) => f.j === j)!;
  const de = (id: string) => js.find((x) => x.id === id)!;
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
            <Fuente ids={tema.fuentes} propio />
          </div>
          <div class="veredicto" aria-live="polite">
            <h3>{de(j).nombre}</h3>
            <Lectura fila={fila} tema={tema} />
            {fila.resultado !== null && <Parecidas key={tid + j} fila={fila} filas={filas} tema={tema} js={js} />}
            <p><a href={`${base}/provincia/${j}/`}>Ver en qué gasta {de(j).corto}</a></p>
          </div>
        </div>
      </section>

      <section class="dos" aria-label="Quiénes rinden más y menos">
        <div class="panel" id="mas"><h2>Les va mejor y gastan igual o menos</h2><p class="suave">Siempre frente a las cinco provincias más parecidas a cada una.</p>{chips("mas")}</div>
        <div class="panel" id="menos"><h2>Les va peor y gastan igual o más</h2><p class="suave">También es una pista: no prueba que administren mal.</p>{chips("menos")}</div>
      </section>
      <section class="panel">
        <h2>¿Y las demás?</h2>
        <p>La comparación no alcanza para decir nada. Algunas gastan más y les va mejor, o al revés. En otras, la diferencia es muy chica o cambia según con cuántas provincias se las compare.</p>
        <p class="aviso"><Atencion /><span><strong>Esto es una pista, no una sentencia.</strong> Muestra dónde conviene preguntar. No prueba que el gasto cause el resultado ni que un gobierno administre mejor.</span></p>
        <details class="plegable">
          <summary>Qué puede torcer la comparación en {tema.nombre.toLowerCase()}</summary>
          <h3 class="solo-compu">Qué puede torcer la comparación en {tema.nombre.toLowerCase()}</h3>
          <Dichos lista={tema.cuidado} />
        </details>
        <details><summary>Ver la tabla completa</summary><div class="desborde" tabIndex={0} role="region" aria-label={`Gasto y resultados en ${tema.nombre.toLowerCase()}`}><table>
          <thead><tr><th>Provincia</th><th class="n">Gasto {tema.gasto}</th><th class="n">Resultado</th><th class="n">{tid === "educacion" ? "Margen que fijamos" : "Margen de error"}</th><th class="n">Sin cobertura médica</th></tr></thead>
          <tbody>{orden.map((f) => <tr key={f.j}><th>{de(f.j).corto}</th><td class="n">{pesos(f.gasto)}</td><td class="n">{f.resultado === null ? "Sin dato" : tema.valor(f.resultado)}</td><td class="n">{f.resultado === null ? "" : `±${decimal(f.margen)}`}</td><td class="n">{decimal(f.sinCobertura)}%</td></tr>)}</tbody>
        </table></div></details>
      </section>

      <section class="panel" aria-labelledby="condiciones">
        <h2 id="condiciones">Cómo se vive: agua, cloacas e internet</h2>
        <p class="suave">Viviendas que tienen cada servicio, según el Censo 2022. No lo cruzamos con el gasto porque depende de décadas de obras de la Nación, las provincias y los municipios.</p>
        <Anillos condiciones={condiciones} j={j} />
        <Fuente ids={["vivienda"]} />
      </section>
    </>
  );
}
