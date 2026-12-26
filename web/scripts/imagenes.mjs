// Genera las imágenes para redes en public/og a partir de los datos procesados.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const csv = (n) => {
  const [c, ...f] = readFileSync(`../datos/procesados/${n}.csv`, "utf8").trimEnd().split("\n").map((l) => l.split(","));
  return f.map((x) => Object.fromEntries(c.map((k, i) => [k, x[i]])));
};
const totales = csv("indicadores").filter((r) => r.planilla === "funcion" && r.concepto === "total" && r.por_habitante);
const letra = "Helvetica Neue, Helvetica, Arial, sans-serif";
const marco = (contenido) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="${letra}" fill="#fff">
<rect width="1200" height="630" fill="#17456e"/>${contenido}
<text x="80" y="560" font-size="34" font-weight="700">¿A dónde va?</text>
<text x="1120" y="560" font-size="26" text-anchor="end" fill="#cfe0f0">Datos oficiales de cada provincia</text></svg>`;
const guardar = (id, s) => sharp(Buffer.from(s)).png({ palette: true }).toFile(`public/og/${id}.png`);

mkdirSync("public/og", { recursive: true });
await guardar("inicio", marco(`<text x="80" y="220" font-size="84" font-weight="700">¿Cuánto gasta tu</text>
<text x="80" y="320" font-size="84" font-weight="700">provincia por vos,</text><text x="80" y="420" font-size="84" font-weight="700">y en qué?</text>`));
const usados = {};
for (const { id, nombre } of csv("jurisdicciones")) {
  const r = totales.filter((t) => t.jurisdiccion === id).at(-1);
  const titulo = id === "buenos-aires" ? "Provincia de Buenos Aires" : nombre;
  const monto = "$" + Number(r.por_habitante).toLocaleString("es-AR");
  usados[id] = `${r.anio} ${monto}`;
  await guardar(id, marco(`<text x="80" y="170" font-size="54" font-weight="700">${titulo}</text>
<text x="80" y="340" font-size="150" font-weight="700" letter-spacing="-3">${monto}</text>
<text x="80" y="415" font-size="40" fill="#cfe0f0">gastó por habitante en ${r.anio}</text>${id === "caba" ? `<text x="80" y="465" font-size="32" fill="#cfe0f0">Incluye servicios que en las provincias pagan los municipios</text>` : ""}`));
}
// El test compara este archivo con los datos para detectar imágenes viejas
writeFileSync("public/og/valores.json", JSON.stringify(usados, null, 2) + "\n");
