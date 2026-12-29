export type Estado = "informado" | "estimado" | "indeterminado" | "faltante";
export const MEDIDAS = ["habitante", "cada100", "total", "real"] as const;
export type Medida = (typeof MEDIDAS)[number];
/** Valores por año, en el orden de `anios`. */
export type Serie = Record<Medida, (number | null)[]> & { estado: Estado[] };
export interface Aviso { jurisdiccion: string; anio: number; planilla: string; efecto: string; cita: string; url: string }
export interface Jurisdiccion { id: string; nombre: string; corto: string; sigla: string }
/** C: qué campos de cada serie viajan. Cada página manda solo los que muestra. */
export interface Paquete<C extends keyof Serie = keyof Serie> {
  anios: number[];
  jurisdicciones: Jurisdiccion[];
  series: Record<string, Record<string, Pick<Serie, C>>>;
  avisos: Aviso[];
}

/** Lo que la ficha necesita de las demás: por rubro y provincia, pesos por habitante, o de cada $100 si ese año no hay población. */
export type Frente = Record<string, Record<string, (number | null)[]>>;

/** Años en que el peso de un rubro se movió al menos $2 de cada $100 y se duplicó, cayó a la mitad o salió de cero. */
export function saltos(cada100: (number | null)[], anios: number[]) {
  return anios.filter((_, i) => {
    const [a, b] = [cada100[i - 1], cada100[i]];
    if (a == null || b == null) return false;
    return Math.abs(b - a) >= 2 && Math.max(a, b) >= 2 * Math.min(a, b);
  });
}

export const TEXTO_ESTADO: Record<Estado, string> = {
  informado: "",
  estimado: "estimado",
  indeterminado: "puede ser estimado",
  faltante: "sin dato",
};
