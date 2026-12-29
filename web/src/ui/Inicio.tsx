import { useLayoutEffect, useState } from "preact/hooks";
import { pesos, redondeado } from "../lib/formato";
import { GRUPOS, TOTAL_GASTO } from "../lib/rubros";
import type { Paquete } from "../lib/tipos";
import { Atencion, Elegir } from "./Controles";
import { Fuente, Segun } from "./Fuente";
import { recordada, recordar } from "./ganchos";
import Mapa from "./Mapa";

const DESTINO = GRUPOS[0];
const MAPA = [TOTAL_GASTO, ...DESTINO.rubros.filter((r) => r.id !== "otros_gastos")];

/** Rubros que el cartel muestra de entrada en el celular. */
const PRIMEROS = 5;

/** p trae dos años: el último y el anterior, por si a una provincia le falta el último. */
export default function Inicio({ p, base }: { p: Omit<Paquete<"habitante" | "cada100">, "avisos">; base: string }) {
  const [j, ponerJ] = useState("buenos-aires");
  const setJ = (id: string) => { ponerJ(id); recordar(id); };
  useLayoutEffect(() => { const id = recordada(p.jurisdicciones); if (id) ponerJ(id); }, []);
  const [rubro, setRubro] = useState("total");
  const [todos, setTodos] = useState(false);
  const u = p.anios.length - 1;
  const i = p.series.total[j].cada100[u] === null ? u - 1 : u;
  const js = p.jurisdicciones;
  const yo = js.find((x) => x.id === j)!;
  const r = MAPA.find((x) => x.id === rubro)!;
  const filas = DESTINO.rubros.map((x) => ({ x, v: p.series[x.id][j].cada100[i]! })).sort((a, b) => b.v - a.v);
  return (
    <div class="inicio">
      <div class="inicio-texto">
        <h1>¿A dónde va la plata de tu provincia?</h1>
        <p class="bajada">Elegí tu provincia y mirá en qué usó su gobierno cada $100 que gastó. Es un proyecto independiente, hecho con datos oficiales.</p>
        <Elegir js={js} valor={j} alCambiar={setJ} etiqueta="Elegí tu provincia" id="provincia" />
        <div class="cartel" aria-live="polite">
          <div class="cartel-cab"><h2>{yo.nombre}</h2><span>{p.anios[i]}</span></div>
          <p>De cada $100 que gastó, fueron a:</p>
          <ul>
            {filas.map(({ x, v }, n) => (
              <li key={x.id} class={n >= PRIMEROS && !todos ? "resto" : ""}><a href={`${base}/provincia/${j}/?r=${x.id}#cien`}><svg viewBox="0 0 20 20" width="20" aria-hidden="true"><path d="M5 15 15 5M7 5h8v8" /></svg><span>{x.nombre}</span><b>{redondeado(v)}</b></a></li>
            ))}
          </ul>
          <button type="button" class="ver-resto solo-celular" aria-expanded={todos} onClick={() => setTodos(!todos)}>
            <span>{todos ? "Ver menos" : `Ver los otros ${filas.length - PRIMEROS} rubros`}</span>
            {!todos && <b>{redondeado(filas.slice(PRIMEROS).reduce((t, f) => t + f.v, 0))}</b>}
          </button>
          <p class="cartel-pie"><b>{pesos(p.series.total[j].habitante[i]!)}</b> por habitante en el año</p>
        </div>
        {j === "caba" && <p class="aviso"><Atencion /><span>CABA también hace de municipio, así que su gasto incluye servicios que en otros lados pagan los municipios. <Segun id="constitucion_caba" /></span></p>}
        {i !== u && <p class="aviso"><Atencion /><span>{yo.corto} no publicó la información completa de {p.anios[u]}. El cartel muestra {p.anios[i]}.</span></p>}
        <div class="acciones">
          <a class="boton principal" href={`${base}/provincia/${j}/`}>Ver {yo.corto} a fondo</a>
          <a class="boton" href={`${base}/comparar/?j=${j},${j === "buenos-aires" ? "cordoba" : "buenos-aires"}&a=${p.anios[i]}`}>Comparar con otra</a>
        </div>
      </div>
      <div class="inicio-mapa">
        <fieldset class="fichitas"><legend>Pintar el mapa según el gasto en</legend>
          <div>{MAPA.map((x) => <label key={x.id}><input type="radio" name="mapa" value={x.id} checked={x.id === rubro} onChange={() => setRubro(x.id)} /><span>{x.corto}</span></label>)}</div>
        </fieldset>
        <Mapa js={js} valores={js.map((x) => p.series[rubro][x.id].habitante[u])} elegida={j} alElegir={setJ} formato={pesos} titulo={`${r.nombre} por habitante en ${p.anios[u]}`} />
        <Fuente ids={["serie_funcion", "poblacion", "mapa"]} propio />
      </div>
    </div>
  );
}
