import type { Dicho } from "../ui/Fuente";
import { pesos } from "./formato";
import type { FuenteId } from "./fuentes";

export type TemaId = "educacion" | "salud" | "seguridad";
export interface Cruce {
  j: string; gasto: number; resultado: number | null; margen: number; sinCobertura: number; parecidas: string[];
  gastoParecidas: number; resultadoParecidas: number; gasta: number; obtiene: number; rinde: "mas" | "menos" | "no concluye" | "sin dato";
}
export interface Condicion { j: string; agua_red: number; cloaca: number; internet: number }
export interface Tema {
  id: TemaId; nombre: string; medida: string; corta: string; gasto: string; masEsMejor: boolean; valor: (v: number) => string; cuidado: Dicho[]; fuentes: FuenteId[];
}
const uno = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const TEMAS: Tema[] = [
  {
    id: "educacion", nombre: "Educación", medida: "Alumnos de escuelas estatales de 6.º grado que alcanzan un nivel satisfactorio o avanzado, promedio de Lengua y Matemática. Aprender 2025.",
    corta: "alumnos con buen nivel", gasto: "por alumno de escuela estatal", masEsMejor: true, valor: (v) => `${uno.format(v)}%`,
    cuidado: [
      { texto: "El gasto es el de todo el rubro Educación y cultura. En algunas provincias puede incluir universidades.", fuente: "universidades" },
      { texto: "También puede incluir aportes a los sueldos de escuelas privadas, así que el valor por alumno estatal queda algo alto.", fuente: "privadas" },
      { texto: "En CABA más de la mitad de los alumnos va a escuelas privadas.", fuente: "matricula" },
      { texto: "La prueba mira un solo grado y dos materias, y participó el 84% de los alumnos del país. No tomamos como diferencia menos de 3 puntos.", fuente: "aprender_informe" },
      { texto: "En la Patagonia hay adicionales por zona en los sueldos docentes, así que la misma plata paga menos cargos.", fuente: "zona" },
      { texto: "Neuquén no entra en la comparación de educación, porque participó el 23,2% de sus alumnos.", fuente: "aprender_informe" },
    ],
    fuentes: ["serie_funcion", "ipc", "matricula", "aprender_lengua", "aprender_matematica", "cobertura_salud"],
  },
  {
    id: "salud", nombre: "Salud", medida: "Bebés que mueren antes de cumplir un año, cada 1.000 nacidos vivos. Promedio 2022 a 2024.",
    corta: "muertes cada 1.000 nacidos", gasto: "por habitante", masEsMejor: false, valor: (v) => uno.format(v),
    cuidado: [
      { texto: "Falta el gasto de los municipios. Los bonaerenses destinaron a salud el 22% de su gasto en 2024.", fuente: "municipios" },
      { texto: "La muerte se cuenta donde vive la madre, aunque el parto o la atención haya sido en otra provincia.", fuente: "residencia" },
      { texto: "CABA atiende a mucha gente de la provincia de Buenos Aires: en 2012, el último dato que encontramos, era el 42,7% de los pacientes de consultorio externo.", fuente: "hospitales_caba" },
    ],
    fuentes: ["serie_funcion", "ipc", "poblacion", "mortalidad_infantil", "nacidos_2023", "nacidos_2024", "cobertura_salud"],
  },
  {
    id: "seguridad", nombre: "Seguridad", medida: "Víctimas de homicidio doloso cada 100.000 habitantes. Promedio 2023 a 2025.",
    corta: "homicidios cada 100.000", gasto: "por habitante", masEsMejor: false, valor: (v) => uno.format(v),
    cuidado: [
      { texto: "Usamos homicidios y no robos porque muchos delitos no se denuncian. En 2016 no se denunció el 66,3% de los delitos contra las personas, y la proporción cambia entre provincias.", fuente: "victimizacion" },
      { texto: "El gasto es solo el de la provincia. No está el de las fuerzas federales que trabajan en ella." },
      { texto: "En provincias chicas unos pocos casos mueven mucho la tasa. Por eso promediamos tres años y mostramos el margen de error." },
    ],
    fuentes: ["serie_funcion", "ipc", "poblacion", "delitos", "cobertura_salud"],
  },
];

const GASTA = { "-1": "Gasta menos que", "0": "Gasta parecido a", "1": "Gasta más que" };
const OBTIENE = { "-1": "Le va peor que a", "0": "No se distingue de", "1": "Le va mejor que a" };
export function leerCruce(c: Cruce, t: Tema) {
  if (c.resultado === null) return null;
  const gasta = { "-1": "Gasta menos", "0": "Gasta parecido", "1": "Gasta más" }[`${c.gasta}` as "0"];
  const fragil = c.obtiene !== 0 && c.obtiene !== c.gasta && c.rinde === "no concluye";
  const veredicto = fragil ? `Le va algo ${c.obtiene > 0 ? "mejor" : "peor"}, pero no es seguro`
    : `${gasta} y le va ${c.obtiene > 0 ? "mejor" : c.obtiene < 0 ? "peor" : "parecido"}`;
  const explica = fragil ? "Si en vez de cinco provincias parecidas miramos cuatro o seis, la conclusión cambia."
    : c.obtiene === 0 ? "La diferencia de resultados es tan chica que no la contamos."
    : c.rinde !== "no concluye" ? "Es una pista para preguntar. No prueba que administre mejor ni peor."
    : c.gasta > 0 ? "No se puede saber si le va mejor por la plata de más."
    : "No se puede saber si le iría mejor con más plata.";
  return {
    veredicto, explica,
    gasto: { texto: GASTA[`${c.gasta}` as keyof typeof GASTA], propio: pesos(c.gasto), otras: pesos(c.gastoParecidas) },
    resultado: { texto: OBTIENE[`${c.obtiene}` as keyof typeof OBTIENE], propio: t.valor(c.resultado), otras: t.valor(c.resultadoParecidas) },
  };
}
