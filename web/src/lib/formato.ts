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
