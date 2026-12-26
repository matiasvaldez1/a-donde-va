export const NOMBRE = "¿A dónde va?";
export const REPO = "https://github.com/matiasvaldez1/a-donde-va";
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
export const ruta = (r: string) => `${base}${r}`;
