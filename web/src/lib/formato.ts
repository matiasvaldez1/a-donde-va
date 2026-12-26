const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const dos = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uno = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

export const pesos = (v: number) => "$" + entero.format(v);
export const cada100 = (v: number) => "$" + dos.format(v);
export const numero = (v: number) => entero.format(v);
export const decimal = (v: number) => uno.format(v);

/** Recibe millones de pesos. Un billón es un millón de millones. */
export function millones(v: number) {
  if (Math.abs(v) >= 1e6) return `$${dos.format(v / 1e6)} billones`;
  if (Math.abs(v) >= 1e3) return `$${entero.format(v / 1e3)} mil millones`;
  return `$${entero.format(v)} millones`;
}
/** Para leyendas, donde alcanza el orden de magnitud. */
export const breve = (v: number) => (v >= 1e6 ? `$${uno.format(v / 1e6)} mill.` : `$${entero.format(v / 1e3)} mil`);
/** Para carteles: pesos enteros, sin inventar un cero cuando hay algo. */
export const redondeado = (v: number) => (v > 0 && v < 0.5 ? "menos de $1" : `$${entero.format(v)}`);
/** Unidad única para un eje de millones de pesos. */
export function escala(max: number) {
  if (max >= 1e6) return { div: 1e6, unidad: "billones de pesos de 2025" };
  if (max >= 1e3) return { div: 1e3, unidad: "miles de millones de pesos de 2025" };
  return { div: 1, unidad: "millones de pesos de 2025" };
}

/** «12% más que», «2,1 veces lo de»: compara dos montos del mismo año. */
export const contraste = (a: number, b: number) =>
  Math.abs(a / b - 1) < 0.01 ? "casi lo mismo que" : a < b ? `${decimal(100 * (1 - a / b))}% menos que` : a / b < 2 ? `${decimal(100 * (a / b - 1))}% más que` : `${decimal(a / b)} veces lo de`;
