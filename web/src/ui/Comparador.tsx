import { useEffect, useMemo, useState } from "preact/hooks";
import { cada100, decimal, pesos } from "../lib/formato";
import { leerComparacion } from "../lib/lectura";
import { GRUPOS, RUBROS, totalDe } from "../lib/rubros";
import { saltos, type Paquete } from "../lib/tipos";
import { Anio, Atencion, Citas, Elegir, Pestanas, Vistas } from "./Controles";
import { recordada, useDatos } from "./ganchos";
import { Fuente, Segun } from "./Fuente";
import Lineas from "./Lineas";
import Puntos, { type Lugar } from "./Puntos";
import Torta from "./Torta";

type Datos = Paquete<"habitante" | "cada100" | "real" | "estado">;

export default function Comparador({ base }: { base: string }) {
  const [p, fallo] = useDatos<Datos>(`${base}/datos/paquete.json`);
  if (!p) return <p class="cargando panel">{fallo ? "No se pudieron cargar los datos. Revisá tu conexión y recargá la página." : "Cargando el comparador…"}</p>;
  return <Tablero p={p} base={base} />;
}

/** Un valor desconocido en el link se ignora y queda el predeterminado. */
function leerLink(p: Datos) {
  const q = new URLSearchParams(location.search);
  const validas = new Set(p.jurisdicciones.map((j) => j.id));
  const pedidas = [...new Set((q.get("j") ?? "").split(","))].filter((j) => validas.has(j)).slice(0, 4);
  const mia = pedidas.length ? null : recordada(p.jurisdicciones);
  if (mia) pedidas.push(mia, mia === "buenos-aires" ? "cordoba" : "buenos-aires");
  for (const j of ["caba", "buenos-aires"]) if (pedidas.length < 2 && !pedidas.includes(j)) pedidas.push(j);
  const g = GRUPOS.find((x) => x.id === q.get("g")) ?? GRUPOS[0];
  const a = Number(q.get("a"));
  return {
    jids: pedidas, gid: g.id, anio: p.anios.includes(a) ? a : p.anios.at(-1)!,
    rid: g.rubros.find((r) => r.id === q.get("r"))?.id ?? null,
    medida: q.get("m") === "cada100" ? "cada100" as const : "habitante" as const,
  };
}

function Tablero({ p, base }: { p: Datos; base: string }) {
  const inicial = useMemo(() => leerLink(p), []);
  const [jids, setJids] = useState(inicial.jids);
  const [gid, setGid] = useState(inicial.gid);
  const [anio, setAnio] = useState(inicial.anio);
  const [rid, setRid] = useState(inicial.rid);
  const [pedida, setMedida] = useState(inicial.medida);
  const [resaltado, setResaltado] = useState<string | null>(null);
  const [vista, setVista] = useState("frente");
  const [copiado, setCopiado] = useState("");
  useEffect(() => {
    history.replaceState(null, "", `?j=${jids.join(",")}&a=${anio}&g=${gid}&m=${pedida}${rid ? `&r=${rid}` : ""}`);
    setCopiado("");
  }, [jids, anio, gid, pedida, rid]);

  const i = p.anios.indexOf(anio);
  const grupo = GRUPOS.find((g) => g.id === gid)!;
  const total = totalDe(grupo);
  const js: Lugar[] = jids.map((id, trazo) => ({ ...p.jurisdicciones.find((j) => j.id === id)!, trazo }));
  const hayPob = p.series.total.caba.habitante[i] !== null;
  const medida = hayPob ? pedida : "cada100";
  const formato = medida === "habitante" ? pesos : cada100;
  const elegir = (r: string) => setRid(r === rid ? null : r);
  const activo = RUBROS.find((r) => r.id === (rid ?? total.id))!;
  const planilla = activo.planilla === "funcion" ? "serie_funcion" : "serie_economica";
  const faltan = js.filter((j) => p.series.total[j.id].cada100[i] === null);
  const frases = leerComparacion(p, js, grupo, i);
  const foco = grupo.rubros.find((r) => r.id === (resaltado ?? rid));

  const conBase = js.filter((j) => p.series[activo.id][j.id].real[0]);
  const sinBase = js.filter((j) => !conBase.includes(j));
  const bruscos = rid ? conBase.flatMap((j) => { const a = saltos(p.series[activo.id][j.id].cada100, p.anios); return a.length ? [`${j.corto} (${a.join(", ")})`] : []; }) : [];

  const compartir = async () => {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: document.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); setCopiado("Link copiado"); }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setCopiado("No se pudo copiar. Copialo de la barra del navegador.");
    }
  };

  return (
    <>
      <section class="contendientes" aria-label="Provincias que estás comparando">
        {js.map((j, n) => (
          <div class={`contendiente t${n}`} key={n}>
            <Elegir placa={`t${n}`} js={p.jurisdicciones} valor={j.id} usadas={jids} etiqueta={`Provincia ${n + 1}`} id={`j${n}`} alCambiar={(id) => setJids(jids.map((x, k) => (k === n ? id : x)))} />
            {js.length > 2 && <button type="button" class="redondo" aria-label={`Quitar ${j.corto}`} onClick={() => setJids(jids.filter((x) => x !== j.id))}><svg viewBox="0 0 20 20" width="16" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" stroke="currentColor" stroke-width="2.5" /></svg></button>}
          </div>
        ))}
        {js.length < 4 && <div class="contendiente agregar"><Elegir js={p.jurisdicciones} valor="" usadas={jids} etiqueta="Sumar otra" id="sumar" vacio="Elegí una provincia" alCambiar={(id) => id && setJids([...jids, id])} /></div>}
      </section>

      <section class="panel" aria-labelledby="cien">
        <div class="barra-control">
          <Pestanas valor={gid} alCambiar={(g) => { setGid(g); setRid(null); setResaltado(null); }} />
          <Anio anios={p.anios} valor={anio} alCambiar={setAnio} />
        </div>
        <div id="avisos">
          {jids.includes("caba") && <p class="aviso"><Atencion /><span><strong>CABA también hace de municipio.</strong> Su gasto incluye servicios que en las provincias suelen pagar los municipios, y ese gasto municipal no está acá. <Segun id="constitucion_caba" /></span></p>}
          {faltan.map((j) => <p class="aviso" key={j.id}><Atencion /><span><strong>{j.corto} no tiene datos de {anio}.</strong> No publicó la información completa. <button type="button" class="enlace" onClick={() => setAnio(anio - 1)}>Ver {anio - 1}</button></span></p>)}
        </div>
        <h2 id="cien">De cada $100 que {grupo.verbo}n, en {anio}</h2>
        {frases.length > 0 && <div class="frases" aria-live="polite">{frases.map((f) => <p key={f}>{f}</p>)}</div>}
        <div class={`tortas de${js.length}`}>
          {js.map((j) => {
            const s = (r: string) => p.series[r][j.id];
            return (
              <figure key={j.trazo}>
                <Torta rubros={grupo.rubros} valores={grupo.rubros.map((r) => s(r.id).cada100[i])} activo={rid} resaltado={resaltado} alResaltar={setResaltado} alElegir={elegir}
                  descripcion={`${j.corto}: reparto de cada $100 en ${anio}. Los valores están en el gráfico de abajo.`}>
                  {s(total.id).cada100[i] === null ? <><b>Sin dato</b><span>{anio}</span></>
                    : foco ? <><b>{cada100(s(foco.id).cada100[i]!)}</b><span>{foco.corto}</span></>
                    : hayPob ? <><b class="largo">{pesos(s(total.id).habitante[i]!)}</b><span>por habitante</span></>
                    : <><b>$100</b><span>Tocá un color</span></>}
                </Torta>
                <figcaption><i class={`placa-html t${j.trazo}`} aria-hidden="true">{j.sigla}</i><a href={`${base}/provincia/${j.id}/`}>{j.corto}</a></figcaption>
              </figure>
            );
          })}
        </div>
        <ul class="leyenda" aria-label="Rubros" onPointerLeave={() => setResaltado(null)}>
          {grupo.rubros.map((r) => <li key={r.id}><button type="button" aria-pressed={rid === r.id} onClick={() => elegir(r.id)} onPointerEnter={(e) => e.pointerType === "mouse" && setResaltado(r.id)}><i class="muestra" style={{ background: r.color }} />{r.corto}</button></li>)}
        </ul>
        {rid && <p class="ayuda"><strong>{activo.nombre}.</strong> {activo.ayuda}</p>}
        <Citas avisos={p.avisos.filter((a) => a.anio === anio && jids.includes(a.jurisdiccion))} js={js} />
        <Fuente ids={hayPob ? [planilla, "poblacion"] : [planilla]} propio />
      </section>

      <Vistas frente="Qué tan lejos están" valor={vista} alCambiar={setVista} />
      <div class={`vistas ver-${vista}`}>
        <section class="panel" aria-labelledby="distancia">
          <div class="barra-control">
            <h2 id="distancia">Qué tan lejos están</h2>
            <fieldset class="pestanas"><legend class="oculto">Medida</legend>
              <label><input type="radio" name="medida" value="habitante" checked={medida === "habitante"} disabled={!hayPob} onChange={() => setMedida("habitante")} /><span>Por habitante</span></label>
              <label><input type="radio" name="medida" value="cada100" checked={medida === "cada100"} onChange={() => setMedida("cada100")} /><span>De cada $100</span></label>
            </fieldset>
          </div>
          <p class="suave">{hayPob ? "Cuanto más separadas las placas, más grande la diferencia. Tocá una fila para verla en todos los gráficos." : "Antes de 2022 no mostramos pesos por habitante, porque las proyecciones de población anteriores no empalman con el último censo."}</p>
          <Puntos p={p} js={js} rubros={grupo.rubros} i={i} medida={medida} formato={formato} activo={rid} alElegir={elegir} />
          <Fuente ids={medida === "habitante" && hayPob ? [planilla, "poblacion"] : [planilla]} propio />
        </section>

        <section class="panel" aria-labelledby="evolucion">
          <h2 id="evolucion">{activo.nombre}: cómo cambió desde {p.anios[0]}</h2>
          <p class="suave">Es el total de cada provincia, no por habitante, ajustado por inflación. {p.anios[0]} vale 100. Un 80 es un 20% menos que ese año. Los puntos vacíos son años con estimaciones.</p>
          {sinBase.length > 0 && <p class="aviso" id="sinbase"><Atencion /><span>Sin línea: {sinBase.map((j) => j.corto).join(", ")}. Informó $0 en {p.anios[0]}, así que no hay punto de partida.</span></p>}
          {bruscos.length > 0 && <p class="aviso" id="saltos"><Atencion /><span><strong>Cambio brusco: {bruscos.join("; ")}.</strong> Puede ser real o que el gasto se haya anotado en otro rubro. La fuente no lo aclara.</span></p>}
          {conBase.length > 0 && <Lineas anios={p.anios} titulo={`${activo.nombre}, ${p.anios[0]} igual a 100`} anio={anio} alAnio={setAnio} formato={decimal} eje={decimal}
            lineas={conBase.map((j) => { const s = p.series[activo.id][j.id]; return { sigla: j.sigla, nombre: j.corto, trazo: j.trazo, estados: s.estado, valores: s.real.map((v) => (v === null ? null : (100 * v) / s.real[0]!)) }; })} />}
          <p class="chico suave">Las diferencias menores a 6% entran en el margen de error del ajuste por inflación.</p>
          <Fuente ids={[planilla, "ipc"]} propio />
        </section>
      </div>

      <p class="acciones"><button type="button" class="boton principal" id="copiar" onClick={compartir}>Compartir esta comparación</button><span role="status" id="copiado">{copiado}</span></p>
    </>
  );
}
