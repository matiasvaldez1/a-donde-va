import { useEffect, useState } from "preact/hooks";
import { cada100, contraste, decimal, escala, millones, numero, pesos } from "../lib/formato";
import { GRUPOS, RUBROS, totalDe } from "../lib/rubros";
import { saltos, type Paquete } from "../lib/tipos";
import { Anio, Atencion, Citas, Elegir, Pestanas } from "./Controles";
import Franja from "./Franja";
import { Fuente, Segun } from "./Fuente";
import { usePaquete } from "./ganchos";
import Lineas from "./Lineas";
import Lista from "./Lista";
import Torta from "./Torta";

interface Props { propio: Paquete; jid: string; base: string; inicio: number; poblacion: Record<number, number> }

export default function Ficha({ propio, jid, base, inicio, poblacion }: Props) {
  const [completo, carga] = usePaquete(`${base}/datos/paquete.json`, null);
  const p = completo ?? propio;
  const [i, setI] = useState(inicio);
  const [gid, setGid] = useState("destino");
  const [rid, setRid] = useState<string | null>(null);
  const [vista, setVista] = useState("frente");
  const [resaltado, setResaltado] = useState<string | null>(null);
  const [contra, setContra] = useState(jid === "buenos-aires" ? "cordoba" : "buenos-aires");
  // La portada enlaza a un rubro puntual
  useEffect(() => {
    const r = new URLSearchParams(location.search).get("r");
    const g = GRUPOS.find((x) => x.rubros.some((y) => y.id === r));
    if (g) { setGid(g.id); setRid(r); }
  }, []);
  const js = p.jurisdicciones;
  const yo = js.find((j) => j.id === jid)!;
  const otra = js.find((j) => j.id === contra)!;
  const anio = p.anios[i];
  const grupo = GRUPOS.find((g) => g.id === gid)!;
  const total = totalDe(grupo);
  const activo = RUBROS.find((r) => r.id === (rid ?? total.id))!;
  const enTorta = grupo.rubros.find((r) => r.id === (resaltado ?? rid));
  const s = p.series[activo.id][jid];
  const falta = p.series.total[jid].total[i] === null;
  const hayPob = !!poblacion[anio];
  const elegir = (r: string) => setRid(r === rid ? null : r);
  const medida = hayPob ? "habitante" : "cada100";
  const formato = hayPob ? pesos : cada100;
  const u = escala(Math.max(...s.real.map((v) => v ?? 0)));
  const bruscos = rid ? saltos(s.cada100, p.anios) : [];
  const mio = s[medida][i];
  const suyo = completo?.series[activo.id][contra][medida][i] ?? null;
  const t = p.series.total[jid];
  const planilla = activo.planilla === "funcion" ? "serie_funcion" : "serie_economica";

  return (
    <>
      <section class="cartel cartel-ancho">
        <div class="cartel-cab"><h1>{yo.nombre}</h1><span>{anio}</span></div>
        {falta ? <p class="grande">Sin dato</p> : hayPob
          ? <p class="grande">{pesos(t.habitante[i]!)} <small>por habitante</small></p>
          : <p class="grande">{millones(t.total[i]!)} <small>en pesos de {anio}</small></p>}
        <div class="cartel-pie">
          <p>{falta ? "No publicó la información completa de este año." : hayPob
            ? <>Gastó {millones(t.total[i]!)} para {numero(poblacion[anio])} personas.</>
            : <>Equivale a {millones(t.real[i]!)} de 2025. El gasto por habitante empieza en 2022.</>}</p>
          <span class="acciones"><a class="boton" href="#consigue">Qué consigue</a><a class="boton" href={`${base}/comparar/?j=${jid},${contra}&a=${anio}`}>Comparar</a></span>
        </div>
      </section>

      {jid === "caba" && <p class="aviso"><Atencion /><span><strong>CABA también hace de municipio.</strong> Su gasto incluye limpieza, alumbrado, plazas y calles, que en las provincias suelen pagar los municipios. <Segun id="constitucion_caba" /></span></p>}
      {inicio < p.anios.length - 1 && <p class="aviso"><Atencion /><span><strong>No hay datos de {p.anios.at(-1)}.</strong> Arrancamos en {p.anios[inicio]}. No conviene compararlo en pesos con {p.anios.at(-1)}, porque hubo inflación en el medio.</span></p>}

      <section class="panel" aria-labelledby="cien">
        <div class="barra-control">
          <Pestanas valor={gid} alCambiar={(g) => { setGid(g); setRid(null); setResaltado(null); }} />
          <Anio anios={p.anios} valor={anio} alCambiar={(a) => setI(p.anios.indexOf(a))} />
        </div>
        <h2 id="cien">De cada $100 que {grupo.verbo}</h2>
        <div class="torta-y-lista">
          <Torta rubros={grupo.rubros} valores={grupo.rubros.map((r) => p.series[r.id][jid].cada100[i])} activo={rid} resaltado={resaltado}
            alResaltar={setResaltado} alElegir={elegir} descripcion={`Reparto de cada $100 en ${anio}. Los valores están en la lista.`}>
            {falta ? <><b>Sin dato</b><span>{anio}</span></>
              : enTorta ? <><b>{cada100(p.series[enTorta.id][jid].cada100[i]!)}</b><span>{enTorta.corto}</span></>
              : <><b>$100</b><span>Tocá un color</span></>}
          </Torta>
          <div>
            <p class="chico suave">Tocá un rubro para ver cuánto es por habitante y en total.</p>
            <Lista p={p} jid={jid} i={i} rubros={grupo.rubros} activo={rid} resaltado={resaltado} alResaltar={setResaltado} alElegir={elegir} />
          </div>
        </div>
        <Citas avisos={p.avisos.filter((a) => a.jurisdiccion === jid && a.anio === anio)} js={[yo]} />
        <Fuente ids={[gid === "destino" ? "serie_funcion" : "serie_economica"]} propio />
        <p class="chico"><a href="#verificar">Verificar cada monto en la planilla oficial</a></p>
      </section>

      <fieldset class="pestanas solo-celular">
        <legend class="oculto">Qué gráfico ver</legend>
        {[["frente", "Frente a las demás"], ["evolucion", "Año por año"]].map(([v, t]) => (
          <label key={v}><input type="radio" name="vista" value={v} checked={v === vista} onChange={() => setVista(v)} /><span>{t}</span></label>
        ))}
      </fieldset>
      <div class={`dos ver-${vista}`}>
        <section class="panel" aria-labelledby="frente">
          <h2 id="frente">{activo.nombre}: frente a las demás</h2>
          <p class="suave">{hayPob ? `Pesos por habitante en ${anio}.` : `De cada $100 en ${anio}.`} Cada punto es una provincia.</p>
          {completo ? <>
            <Franja js={js} valores={js.map((j) => completo.series[activo.id][j.id][medida][i])} propia={jid} contra={contra} alContra={setContra} formato={formato} titulo={activo.nombre} />
            <Elegir js={js.filter((j) => j.id !== jid)} valor={contra} alCambiar={setContra} etiqueta="Comparar con" id="contra" />
            {mio !== null && suyo !== null && mio > 0 && suyo > 0 && <p class="frase">{yo.corto} {grupo.verbo} <strong>{contraste(mio, suyo)}</strong> {otra.corto}{hayPob ? " por habitante" : " de cada $100"}.</p>}
            {(contra === "caba" || jid === "caba") && <p class="aviso"><Atencion /><span>CABA también hace de municipio, así que paga servicios que en las provincias no están en esta cuenta.</span></p>}
          </> : <p class="cargando">{carga === "error" ? "No se pudieron cargar las demás provincias. Recargá la página." : "Cargando las demás provincias…"}</p>}
          <Fuente ids={hayPob ? [planilla, "poblacion"] : [planilla]} propio />
        </section>
        <section class="panel" aria-labelledby="evolucion">
          <h2 id="evolucion">{activo.nombre}: año por año</h2>
          <p class="suave">En {u.unidad}. Es el total de la provincia, no por habitante. Los puntos vacíos son años con estimaciones.</p>
          <Lineas anios={p.anios} titulo={`${activo.nombre} por año`} anio={anio} alAnio={(a) => setI(p.anios.indexOf(a))} formato={millones} eje={(v) => decimal(v / u.div)}
            lineas={[{ sigla: yo.sigla, nombre: yo.corto, trazo: 0, valores: s.real, estados: s.estado }]} />
          {bruscos.length > 0 && <p class="aviso"><Atencion /><span><strong>Cambio brusco en {bruscos.join(", ")}.</strong> Puede ser real o que el gasto se haya anotado en otro rubro. La fuente no lo aclara.</span></p>}
          <p class="chico suave">Las diferencias menores a 6% entran en el margen de error del ajuste por inflación.</p>
          <Fuente ids={[planilla, "ipc"]} propio />
        </section>
      </div>
    </>
  );
}
