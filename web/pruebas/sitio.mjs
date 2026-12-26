// Abre el sitio compilado en Chrome y comprueba cifras, avisos, links y accesibilidad.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { chromium } from "playwright-core";

const BASE = process.env.BASE ?? "/a-donde-va";
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".csv": "text/csv", ".woff2": "font/woff2" };
const archivo = (url) => {
  const p = decodeURIComponent(url.split(/[?#]/)[0]);
  if (!p.startsWith(BASE + "/")) return null;
  const f = join("dist", p.slice(BASE.length), p.endsWith("/") ? "index.html" : "");
  return existsSync(f) && statSync(f).isFile() ? f : null;
};
const servidor = createServer((q, r) => {
  const f = archivo(q.url);
  r.writeHead(f ? 200 : 404, { "Content-Type": TIPOS[extname(f ?? "")] ?? "text/plain" });
  r.end(f ? readFileSync(f) : "");
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const raiz = `http://127.0.0.1:${servidor.address().port}${BASE}`;

const [cab, ...filas] = readFileSync("../datos/procesados/indicadores.csv", "utf8").trimEnd().split("\n").map((l) => l.split(","));
const ind = new Map(filas.map((f) => { const o = Object.fromEntries(cab.map((c, i) => [c, f[i]])); return [`${o.planilla}/${o.concepto}/${o.jurisdiccion}/${o.anio}`, o]; }));
const pesos = (v) => "$" + Number(v).toLocaleString("es-AR");
const dos = (v) => "$" + Number(v).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const navegador = await chromium.launch({ channel: "chrome" });
const errores = [];
let fallas = 0;
async function prueba(nombre, fn, opciones = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1200, height: 900 }, ...opciones });
  const pag = await ctx.newPage();
  pag.on("pageerror", (e) => errores.push(`${nombre}: ${e.message}`));
  try { await fn(pag, ctx); console.log("ok     " + nombre); }
  catch (e) { fallas++; console.log(`FALLA  ${nombre}\n       ${e.message.slice(0, 1500)}`); }
  await ctx.close();
}
const comparar = async (pag, q = "") => {
  await pag.goto(`${raiz}/comparar/${q}`);
  await pag.waitForSelector("#barras > li");
};
/** {rubro: [[provincia, valor]]} tal como se ve en pantalla */
const leer = (pag) => pag.$$eval("#barras > li", (ls) => Object.fromEntries(ls.map((l) => [
  l.querySelector("h3").textContent, [...l.querySelectorAll(".grupo li")].map((x) => [x.children[0].textContent, x.querySelector(".valor").firstChild.textContent]),
])));

const jids = readdirSync("dist/provincia");
await prueba("las 24 fichas muestran la cifra del archivo publicado", async (pag) => {
  assert.equal(jids.length, 24);
  for (const j of jids) {
    await pag.goto(`${raiz}/provincia/${j}/`);
    const anio = j === "la-pampa" ? 2024 : 2025;
    assert.equal(await pag.textContent(".heroe"), pesos(ind.get(`funcion/total/${j}/${anio}`).por_habitante), j);
    assert.ok((await pag.textContent("#destino ~ .barras")).includes(dos(ind.get(`funcion/salud/${j}/${anio}`).de_cada_100)), j);
    await pag.waitForSelector("#lineas svg path");
  }
});
await prueba("cada reparto suma $100", async (pag) => {
  for (const j of jids) {
    await pag.goto(`${raiz}/provincia/${j}/`);
    const sumas = await pag.$$eval(".barras", (us) => us.map((u) => [...u.querySelectorAll(".valor:not(.suave)")]
      .reduce((t, v) => t + Number(v.lastChild.textContent.replace(/[$.]/g, "").replace(",", ".")), 0)));
    assert.equal(sumas.length, 3);
    for (const s of sumas) assert.ok(Math.abs(s - 100) < 0.15, `${j}: ${s}`);
  }
});
await prueba("el comparador muestra las cifras correctas", async (pag) => {
  await comparar(pag);
  const v = await leer(pag);
  assert.deepEqual(v["Gasto total"], [["CABA", "$4.465.313"], ["Prov. de Buenos Aires", "$2.096.636"], ["Formosa", "$4.383.133"]]);
  assert.equal(v["Otros servicios urbanos"][1][1], "$0");
  assert.ok((await pag.textContent("#avisos")).includes("CABA también hace de municipio"));
});
await prueba("el link conserva la selección y las posiciones", async (pag) => {
  await comparar(pag, "?j=salta,jujuy,,chaco&m=cada100&g=uso&a=2023&r=salud");
  const antes = await leer(pag);
  assert.deepEqual(antes["Sueldos"].map((x) => x[0]), ["Salta", "Jujuy", "Chaco"]);
  assert.equal(antes["Sueldos"][0][1], dos(ind.get("economica/personal/salta/2023").de_cada_100));
  await pag.selectOption("#anio", "2024");
  const url = pag.url();
  const ahora = await leer(pag);
  await pag.goto("about:blank");
  await pag.goto(url);
  await pag.waitForSelector("#barras > li");
  assert.deepEqual(await leer(pag), ahora);
  assert.equal(await pag.inputValue("#j3"), "chaco");
});
await prueba("copiar link", async (pag, ctx) => {
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  await comparar(pag);
  await pag.click("#copiar");
  await pag.waitForFunction(() => document.querySelector("#copiado").textContent === "Link copiado");
  assert.equal(await pag.evaluate(() => navigator.clipboard.readText()), pag.url());
});
await prueba("un link roto no rompe la página", async (pag) => {
  await comparar(pag, "?j=narnia,caba&m=<b>&a=1900&g=x&r=y");
  assert.ok((await leer(pag))["Gasto total"].length >= 2);
});
await prueba("La Pampa 2025 dice sin dato y ofrece 2024", async (pag) => {
  await comparar(pag, "?j=la-pampa,salta");
  assert.equal((await leer(pag))["Gasto total"][0][1], "Sin dato");
  await pag.click("text=Ver 2024");
  assert.equal((await leer(pag))["Gasto total"][0][1], pesos(ind.get("funcion/total/la-pampa/2024").por_habitante));
});
await prueba("antes de 2022 no hay pesos por habitante", async (pag) => {
  await comparar(pag, "?j=caba,salta&a=2019");
  assert.equal(await pag.inputValue("#medida"), "cada100");
  assert.ok((await pag.textContent("#avisos")).includes("Antes de 2022"));
  assert.ok((await pag.textContent("#barras")).includes("$"));
});
await prueba("los estimados se ven como estimados", async (pag) => {
  await comparar(pag, "?j=jujuy,salta&a=2022");
  assert.ok((await pag.textContent("#barras > li:first-child li:first-child")).includes("estimado"));
  assert.ok(!(await pag.textContent("#barras > li:first-child li:last-child")).includes("estimado"));
});
await prueba("no se puede repetir una provincia", async (pag) => {
  await comparar(pag);
  assert.equal(await pag.$eval('#j1 option[value="caba"]', (o) => o.disabled), true);
});
await prueba("un rubro sin base explica por qué no hay línea", async (pag) => {
  await comparar(pag, "?j=caba,buenos-aires&r=seguridad_social");
  assert.ok((await pag.textContent("#sinbase")).includes("Sin línea: CABA."));
  await pag.waitForSelector("#lineas path", { state: "attached" });
  assert.equal((await pag.$$("#lineas path")).length, 1);
});
await prueba("avisa los cambios bruscos de un rubro", async (pag) => {
  await comparar(pag, "?j=san-luis,salta&r=salud");
  assert.ok((await pag.textContent("#saltos")).includes("San Luis (2024, 2025)."));
  await pag.selectOption("#rubro", "total");
  assert.equal(await pag.isVisible("#saltos"), false);
});
await prueba("se recorre con teclado", async (pag) => {
  await pag.goto(`${raiz}/`);
  await pag.selectOption("#provincia", { label: "Salta" });
  await pag.press("#provincia", "Tab");
  await pag.keyboard.press("Enter");
  await pag.waitForURL("**/provincia/salta/");
  await pag.waitForSelector("#lineas svg");
  await pag.focus("#lineas svg");
  await pag.keyboard.press("ArrowLeft");
  assert.ok((await pag.textContent(".globo")).startsWith("2024"));
});
await prueba("sin JavaScript las fichas muestran sus datos", async (pag) => {
  await pag.goto(`${raiz}/provincia/formosa/`);
  assert.equal(await pag.textContent(".heroe"), "$4.383.133");
}, { javaScriptEnabled: false });
await prueba("todos los links internos existen", async (pag) => {
  const vistos = new Set(), cola = [`${BASE}/`];
  while (cola.length) {
    const r = cola.pop();
    if (vistos.has(r)) continue;
    vistos.add(r);
    assert.ok(archivo(r), `no existe ${r}`);
    if (!r.endsWith("/")) continue;
    await pag.goto(new URL(r, raiz).href);
    cola.push(...await pag.$$eval("a[href], option[value^='/']", (as) => as.map((a) => new URL(a.href ?? a.value, location.href)).filter((u) => u.origin === location.origin).map((u) => u.pathname)));
    const og = await pag.getAttribute('meta[property="og:image"]', "content");
    assert.ok(archivo(new URL(og).pathname), `falta ${og}`);
  }
  assert.ok(vistos.size > 30);
});
await prueba("las imágenes para redes están al día", async () => {
  const v = JSON.parse(readFileSync("public/og/valores.json", "utf8"));
  for (const j of jids) {
    const anio = j === "la-pampa" ? 2024 : 2025;
    assert.equal(v[j], `${anio} ${pesos(ind.get(`funcion/total/${j}/${anio}`).por_habitante)}`, "correr npm run imagenes");
  }
});

const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const PAGINAS = ["/", "/comparar/?j=caba,buenos-aires,formosa,la-pampa", "/provincia/caba/", "/provincia/la-pampa/", "/metodologia/"];
for (const [tema, ancho] of [["light", 1200], ["dark", 1200], ["light", 360], ["dark", 360]]) {
  await prueba(`accesibilidad y ancho: ${tema}, ${ancho}px`, async (pag) => {
    for (const p of PAGINAS) {
      await pag.goto(raiz + p);
      if (p.includes("comparar")) await pag.waitForSelector("#barras > li");
      const sobra = await pag.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(sobra <= 0, `${p} se desborda ${sobra}px`);
      await pag.evaluate(axe);
      const v = await pag.evaluate(async () => (await axe.run()).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.html.slice(0, 140)).join(" | ")}`));
      assert.deepEqual(v, [], p);
    }
  }, { colorScheme: tema, viewport: { width: ancho, height: 800 } });
}
if (process.env.CAPTURAS) for (const [n, p, w, tema] of [["inicio", "/", 1200, "light"], ["comparar", "/comparar/", 1200, "light"], ["comparar-movil", "/comparar/?j=caba,buenos-aires,formosa,la-pampa", 360, "dark"], ["ficha", "/provincia/buenos-aires/", 1200, "light"], ["ficha-movil", "/provincia/la-pampa/", 360, "light"], ["metodologia", "/metodologia/", 1200, "light"]]) {
  const ctx = await navegador.newContext({ viewport: { width: w, height: 900 }, colorScheme: tema });
  const pag = await ctx.newPage();
  await pag.goto(raiz + p, { waitUntil: "networkidle" });
  await pag.screenshot({ path: join(process.env.CAPTURAS, n + ".png"), fullPage: true });
  await ctx.close();
}
await navegador.close();
servidor.close();
for (const e of errores) console.log("error de JavaScript en " + e);
process.exit(fallas || errores.length ? 1 : 0);
