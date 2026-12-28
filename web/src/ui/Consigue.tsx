import { TEMAS, type Condicion, type Cruce, type Tema, type TemaId } from "../lib/temas";
import type { Jurisdiccion } from "../lib/tipos";
import { Atencion } from "./Controles";
import { Dichos, Fuente } from "./Fuente";
import { Anillos, Lectura, Parecidas } from "./Lectura";

interface Props { yo: Jurisdiccion; js: Jurisdiccion[]; cruces: Record<TemaId, Cruce[]>; condiciones: Condicion[]; base: string }

/** Una línea con todas las provincias: la propia llena, las parecidas con borde. */
function Tira({ filas, fila, valor, invertir = false, extremos }: { filas: Cruce[]; fila: Cruce; valor: (c: Cruce) => number; invertir?: boolean; extremos: [string, string] }) {
  const vs = filas.map(valor), min = Math.min(...vs), max = Math.max(...vs);
  const x = (c: Cruce) => { const p = (valor(c) - min) / (max - min); return 12 + 276 * (invertir ? 1 - p : p); };
  const clase = (c: Cruce) => (c === fila ? "propia" : fila.parecidas.includes(c.j) ? "par" : "");
  const capa = (c: Cruce) => ["", "par", "propia"].indexOf(clase(c));
  return (
    <div class="tira">
      <svg viewBox="0 0 300 26" aria-hidden="true">
        <line x1={12} x2={288} y1={13} y2={13} />
        {[...filas].sort((a, b) => capa(a) - capa(b)).map((c) => <circle key={c.j} class={clase(c)} cx={x(c)} cy={13} r={c === fila ? 9 : 5} />)}
      </svg>
      <p><span>{extremos[0]}</span><span>{extremos[1]}</span></p>
    </div>
  );
}

function TarjetaTema({ tema, filas, yo, js, base }: { tema: Tema; filas: Cruce[]; yo: Jurisdiccion; js: Jurisdiccion[]; base: string }) {
  const fila = filas.find((f) => f.j === yo.id)!;
  return (
    <article class="panel tema" data-tema={tema.id}>
      <h3>{tema.nombre}</h3>
      <p class="suave chico">{tema.medida}</p>
      <Lectura fila={fila} tema={tema} />
      <details class="plegable">
        <summary>{fila.resultado === null ? "Ver advertencias" : "Ver parecidas y advertencias"}</summary>
        {fila.resultado !== null && <>
          <p class="chico suave">Punto verde: {yo.corto}. Con borde: sus parecidas.</p>
          <Tira filas={filas} fila={fila} valor={(c) => c.gasto} extremos={["Gasta menos", "Gasta más"]} />
          <Tira filas={filas.filter((f) => f.resultado !== null)} fila={fila} valor={(c) => c.resultado!} invertir={!tema.masEsMejor} extremos={["Peor resultado", "Mejor resultado"]} />
          <Parecidas fila={fila} filas={filas} tema={tema} js={js} />
        </>}
        <details class="chico"><summary>Qué puede torcer esta comparación</summary><Dichos lista={tema.cuidado} /></details>
        <p><a href={`${base}/resultados/?t=${tema.id}&j=${yo.id}`}>Ver {tema.nombre.toLowerCase()} en todas las provincias</a></p>
      </details>
      <Fuente ids={tema.fuentes} propio />
    </article>
  );
}

export default function Consigue({ yo, js, cruces, condiciones, base }: Props) {
  return (
    <>
      <section class="consigue" aria-labelledby="consigue">
        <h2 id="consigue">Qué consigue con esa plata</h2>
        <p class="suave">Gasto promedio de 2022 a 2024, en pesos de 2025, frente a las cinco provincias de situación social más parecida.</p>
        <div class="temas">{TEMAS.map((t) => <TarjetaTema key={t.id} tema={t} filas={cruces[t.id]} yo={yo} js={js} base={base} />)}</div>
        <p class="aviso"><Atencion /><span><strong>Esto es una pista, no una sentencia.</strong> No prueba que el gasto cause el resultado ni que un gobierno administre mejor. <a href={`${base}/metodologia/#cruces`}>Cómo hacemos la comparación</a></span></p>
      </section>
      <section class="panel" aria-labelledby="condiciones">
        <h2 id="condiciones">Cómo se vive: agua, cloacas e internet</h2>
        <p class="suave">Viviendas que tienen cada servicio, según el Censo 2022. No lo cruzamos con el gasto porque depende de décadas de obras de la Nación, las provincias y los municipios.</p>
        <Anillos condiciones={condiciones} j={yo.id} />
        <Fuente ids={["vivienda"]} />
      </section>
    </>
  );
}
