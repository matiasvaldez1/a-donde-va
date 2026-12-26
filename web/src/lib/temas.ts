import { pesos } from "./formato";

export type TemaId = "educacion" | "salud" | "seguridad";
export interface Cruce {
  j: string; gasto: number; resultado: number | null; margen: number; sinCobertura: number; parecidas: string[];
  gastoParecidas: number; resultadoParecidas: number; gasta: number; obtiene: number; rinde: "mas" | "menos" | "no concluye" | "sin dato";
}
export interface Condicion { j: string; agua_red: number; cloaca: number; internet: number }
export interface Tema {
  id: TemaId; nombre: string; medida: string; corta: string; gasto: string; masEsMejor: boolean; valor: (v: number) => string; cuidado: string[];
}
const uno = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const TEMAS: Tema[] = [
  {
    id: "educacion", nombre: "Educación", medida: "Alumnos de escuelas estatales de 6.º grado que alcanzan un nivel satisfactorio o avanzado, promedio de Lengua y Matemática. Aprender 2025.",
    corta: "alumnos con buen nivel", gasto: "por alumno de escuela estatal", masEsMejor: true, valor: (v) => `${uno.format(v)}%`,
    cuidado: [
      "El gasto incluye cultura, universidades provinciales y subsidios a escuelas privadas, así que el valor por alumno estatal queda algo alto. Más en CABA, donde la mitad de los alumnos va a privadas.",
      "La prueba mira un solo grado y dos materias, y no participan todos los alumnos. No tomamos como diferencia menos de 3 puntos.",
      "En la Patagonia los sueldos y los costos son más altos: la misma plata rinde menos.",
    ],
  },
  {
    id: "salud", nombre: "Salud", medida: "Bebés que mueren antes de cumplir un año, cada 1.000 nacidos vivos. Promedio 2022 a 2024.",
    corta: "muertes cada 1.000 nacidos", gasto: "por habitante", masEsMejor: false, valor: (v) => uno.format(v),
    cuidado: [
      "Faltan los hospitales municipales, que pesan mucho en la provincia de Buenos Aires, y los nacionales. Su gasto real en salud pública es mayor al que ves.",
      "La mortalidad infantil también depende de la pobreza, la vivienda y el agua. Se cuenta por el lugar donde vive la madre, aunque se haya atendido en otra provincia.",
      "CABA atiende en sus hospitales a mucha gente del conurbano: paga por personas que no están en su cuenta.",
    ],
  },
  {
    id: "seguridad", nombre: "Seguridad", medida: "Víctimas de homicidio doloso cada 100.000 habitantes. Promedio 2023 a 2025.",
    corta: "homicidios cada 100.000", gasto: "por habitante", masEsMejor: false, valor: (v) => uno.format(v),
    cuidado: [
      "Usamos homicidios porque casi todos se registran. Los robos dependen de cuánta gente denuncia, y eso cambia entre provincias.",
      "Un homicidio tiene causas que la policía provincial no maneja sola, como el narcotráfico. Tampoco está el gasto de las fuerzas federales.",
      "En provincias chicas unos pocos casos mueven mucho la tasa. Por eso promediamos tres años y mostramos el margen de error.",
    ],
  },
];

const GASTA = { "-1": "Gasta menos que", "0": "Gasta parecido a", "1": "Gasta más que" };
const OBTIENE = { "-1": "Le va peor que a", "0": "No se distingue de", "1": "Le va mejor que a" };
export function leerCruce(c: Cruce, t: Tema) {
  if (c.resultado === null) return null;
  const veredicto = c.rinde === "mas" ? "Obtiene mejores resultados sin gastar más"
    : c.rinde === "menos" ? "Obtiene peores resultados sin gastar menos"
    : c.obtiene > 0 && c.gasta > 0 ? "Le va mejor, pero también gasta más"
    : c.obtiene < 0 && c.gasta < 0 ? "Le va peor, pero también gasta menos"
    : c.obtiene === 0 ? "Los resultados no se distinguen de los de sus parecidas"
    : "La diferencia cambia según con cuántas se la compare";
  return {
    veredicto,
    gasto: { texto: GASTA[`${c.gasta}` as keyof typeof GASTA], propio: pesos(c.gasto), otras: pesos(c.gastoParecidas) },
    resultado: { texto: OBTIENE[`${c.obtiene}` as keyof typeof OBTIENE], propio: t.valor(c.resultado), otras: t.valor(c.resultadoParecidas) },
  };
}
