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
const cola = [], solas = [];
/** `sola`: depende de tiempos, no comparte la máquina con otras */
const prueba = (nombre, fn, { sola, ...opciones } = {}) => (sola ? solas : cola).push(() => correr(nombre, fn, opciones));
async function correr(nombre, fn, opciones) {
  const ctx = await navegador.newContext({ viewport: { width: 1200, height: 900 }, ...opciones });
  const pag = await ctx.newPage();
  pag.on("pageerror", (e) => errores.push(`${nombre}: ${e.message}`));
  try { await fn(pag, ctx); console.log("ok     " + nombre); }
  catch (e) { fallas++; console.log(`FALLA  ${nombre}\n       ${e.message.slice(0, 1500)}`); }
  await ctx.close();
}
const listo = (pag) => pag.waitForFunction(() => !document.querySelector("astro-island[ssr]"));
const comparar = async (pag, q = "") => {
  await pag.goto(`${raiz}/comparar/${q}`);
  await pag.waitForSelector(".punto-fila");
};
const ficha = async (pag, j) => {
  await pag.goto(`${raiz}/provincia/${j}/`);
  await listo(pag);
};
const aNumero = (t) => Number(t.replace(/[$.]/g, "").replace(",", "."));
/** {rubro: {sigla: valor}} tal como se ve en pantalla */
const leer = (pag) => pag.$$eval(".punto-fila", (fs) => Object.fromEntries(fs.map((f) => [
  f.dataset.rubro, Object.fromEntries([...f.querySelectorAll(".punto-valores > span")].map((x) => [x.querySelector("i").textContent, x.lastChild.textContent])),
])));
const centros = (pag) => pag.$$eval(".torta-centro b", (b) => b.map((x) => x.textContent));
/** Mueve el año con las flechas, como con teclado */
const irA = async (pag, anio) => {
  await pag.focus("#anio");
  while (Number(await pag.inputValue("#anio")) > anio) await pag.keyboard.press("ArrowLeft");
};

const jids = readdirSync("dist/provincia");
prueba("las 24 fichas muestran la cifra del archivo publicado", async (pag) => {
  assert.equal(jids.length, 24);
  for (const j of jids) {
    await ficha(pag, j);
    const anio = j === "la-pampa" ? 2024 : 2025;
    assert.ok((await pag.textContent(".grande")).startsWith(pesos(ind.get(`funcion/total/${j}/${anio}`).por_habitante)), j);
    assert.equal(await pag.textContent('.lista [data-rubro="salud"] .valor'), dos(ind.get(`funcion/salud/${j}/${anio}`).de_cada_100), j);
  }
});
prueba("cada torta suma $100 en las tres pestañas", async (pag) => {
  for (const j of jids) {
    await ficha(pag, j);
    for (const g of ["destino", "uso", "ingresos"]) {
      await pag.check(`input[value="${g}"]`);
      const v = await pag.$$eval(".lista > li > button .valor", (vs) => vs.map((x) => x.textContent));
      const suma = v.reduce((t, x) => t + aNumero(x), 0);
      assert.ok(Math.abs(suma - 100) < 0.1, `${j} ${g}: ${suma}`);
    }
  }
});
prueba("el mapa cambia la provincia y el rubro", async (pag) => {
  await pag.goto(`${raiz}/`);
  await listo(pag);
  assert.ok((await pag.textContent(".cartel")).includes("$2.096.636"));
  await pag.click('.mapa path[data-j="chubut"]');
  assert.equal(await pag.inputValue("#provincia"), "chubut");
  await pag.click('.mapa circle.prov');
  assert.equal(await pag.inputValue("#provincia"), "caba");
  assert.ok((await pag.textContent(".cartel")).includes("$4.465.313"));
  assert.ok((await pag.textContent(".inicio-texto")).includes("CABA también hace de municipio"));
  await pag.check('input[value="salud"]');
  assert.ok((await pag.textContent(".mapa-lectura")).includes(pesos(ind.get("funcion/salud/caba/2025").por_habitante)));
  await pag.selectOption("#provincia", "la-pampa");
  assert.ok((await pag.textContent(".mapa-lectura")).includes("Sin dato"));
  assert.ok((await pag.textContent(".cartel")).includes("2024"));
});
prueba("tocar un rubro lo marca en todos los gráficos de la ficha", async (pag) => {
  await ficha(pag, "san-luis");
  await pag.click('.lista [data-rubro="salud"]');
  assert.equal(await pag.getAttribute('.lista [data-rubro="salud"]', "aria-pressed"), "true");
  assert.ok((await pag.textContent("#frente")).startsWith("Salud"));
  assert.ok((await pag.textContent("#evolucion")).startsWith("Salud"));
  assert.ok((await pag.textContent(".torta-centro")).includes("Salud"));
  assert.ok((await pag.textContent(".dos")).includes("Cambio brusco en 2024, 2025"));
  await pag.click('.lista [data-rubro="salud"]');
  assert.ok((await pag.textContent("#frente")).startsWith("Gasto total"));
  await pag.locator('.torta path[data-rubro="educacion_cultura"]').dispatchEvent("click");
  assert.equal(await pag.getAttribute('.lista [data-rubro="educacion_cultura"]', "aria-pressed"), "true");
});
prueba("el comparador muestra las cifras correctas", async (pag) => {
  const js = ["caba", "buenos-aires", "formosa"];
  await comparar(pag, `?j=${js}`);
  assert.deepEqual(await centros(pag), ["$4.465.313", "$2.096.636", "$4.383.133"]);
  assert.deepEqual(Object.values((await leer(pag)).salud), js.map((j) => pesos(ind.get(`funcion/salud/${j}/2025`).por_habitante)));
  assert.ok((await pag.textContent("#avisos")).includes("CABA también hace de municipio"));
  await pag.click('.leyenda button:has-text("Salud")');
  assert.deepEqual(await centros(pag), js.map((j) => dos(ind.get(`funcion/salud/${j}/2025`).de_cada_100)));
});
prueba("se suman y se quitan provincias", async (pag) => {
  await comparar(pag);
  await pag.selectOption("#sumar", "salta");
  await pag.selectOption("#sumar", "chaco");
  assert.equal((await pag.$$(".torta")).length, 4);
  assert.equal(await pag.$("#sumar"), null);
  await pag.click('[aria-label="Quitar CABA"]');
  await pag.waitForFunction(() => location.search.includes("j=buenos-aires,salta,chaco&"));
});
prueba("el link conserva la selección", async (pag) => {
  await comparar(pag, "?j=salta,jujuy,,chaco&m=cada100&g=uso&a=2023&r=salud");
  assert.equal(Object.values((await leer(pag)).personal)[0], dos(ind.get("economica/personal/salta/2023").de_cada_100));
  await irA(pag, 2021);
  await pag.click('.punto-fila[data-rubro="personal"]');
  await pag.waitForFunction(() => location.search.includes("r=personal"));
  const url = pag.url(), ahora = await leer(pag);
  await pag.goto("about:blank");
  await pag.goto(url);
  await pag.waitForSelector(".punto-fila");
  assert.deepEqual(await leer(pag), ahora);
  assert.equal(await pag.inputValue("#j2"), "chaco");
  assert.equal(await pag.inputValue("#anio"), "2021");
  assert.equal(await pag.getAttribute('.punto-fila[data-rubro="personal"]', "aria-pressed"), "true");
});
prueba("copiar link", async (pag, ctx) => {
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  await comparar(pag);
  await pag.click("#copiar");
  await pag.waitForFunction(() => document.querySelector("#copiado").textContent === "Link copiado");
  assert.equal(await pag.evaluate(() => navigator.clipboard.readText()), pag.url());
});
prueba("un link roto no rompe la página", async (pag) => {
  await comparar(pag, "?j=narnia,caba,caba&m=<b>&a=1900&g=x&r=y");
  assert.equal((await pag.$$(".torta")).length, 2);
});
prueba("La Pampa 2025 dice sin dato y ofrece 2024", async (pag) => {
  await comparar(pag, "?j=la-pampa,salta");
  assert.equal((await centros(pag))[0], "Sin dato");
  await pag.click("text=Ver 2024");
  assert.equal((await centros(pag))[0], pesos(ind.get("funcion/total/la-pampa/2024").por_habitante));
  await ficha(pag, "la-pampa");
  assert.ok((await pag.textContent("main")).includes("No hay datos de 2025"));
  await pag.focus("#anio");
  await pag.keyboard.press("ArrowRight");
  assert.equal(await pag.textContent(".grande"), "Sin dato");
  assert.equal(await pag.textContent('.lista [data-rubro="salud"] .valor'), "Sin dato");
});
prueba("antes de 2022 no hay pesos por habitante", async (pag) => {
  await comparar(pag, "?j=caba,salta&a=2019");
  assert.equal(await pag.isDisabled('input[value="habitante"]'), true);
  assert.equal(await pag.isChecked('input[value="cada100"]'), true);
  assert.ok((await pag.textContent("main")).includes("Antes de 2022 no mostramos pesos por habitante"));
  await ficha(pag, "salta");
  await irA(pag, 2019);
  assert.ok((await pag.textContent(".cartel")).includes("empieza en 2022"));
  assert.ok(!(await pag.textContent("main")).includes("NaN"));
});
prueba("los estimados se ven como estimados", async (pag) => {
  await ficha(pag, "jujuy");
  await irA(pag, 2022);
  assert.ok((await pag.textContent(".lista")).includes("estimado"));
  assert.ok(await pag.$(".punto.hueco"));
  await ficha(pag, "salta");
  await irA(pag, 2022);
  assert.ok(!(await pag.textContent(".lista")).includes("estimado"));
});
prueba("la ficha aclara que CABA es municipio al compararla", async (pag) => {
  await ficha(pag, "salta");
  await pag.waitForSelector("#contra");
  assert.ok(!(await pag.textContent(".dos")).includes("municipio"));
  await pag.selectOption("#contra", "caba");
  assert.ok((await pag.textContent(".dos")).includes("CABA también hace de municipio"));
});
prueba("frente a las demás muestra las cifras del archivo", async (pag) => {
  for (const [j, rubro, anio] of [["salta", "total", 2025], ["salta", "salud", 2023], ["la-pampa", "educacion_cultura", 2024], ["chubut", "seguridad", 2019]]) {
    await ficha(pag, j);
    await pag.waitForSelector("#contra");
    if (rubro !== "total") await pag.click(`.lista [data-rubro="${rubro}"]`);
    await irA(pag, anio);
    const cifra = (x) => { const f = ind.get(`funcion/${rubro}/${x}/${anio}`); return anio < 2022 ? dos(f.de_cada_100) : pesos(f.por_habitante); };
    const con = jids.filter((x) => ind.get(`funcion/${rubro}/${x}/${anio}`).de_cada_100 !== "");
    assert.equal(await pag.locator(".bolita").count(), con.length, `${j} ${rubro} ${anio}`);
    for (const c of con.filter((x) => x !== j)) {
      await pag.selectOption("#contra", c);
      const [propia, otra] = await pag.$$eval(".franja .lectura > span", (e) => e.map((x) => x.childNodes[1].textContent));
      assert.deepEqual([propia, otra], [cifra(j), cifra(c)], `${j} ${c} ${rubro} ${anio}`);
    }
  }
});
prueba("no se puede repetir una provincia", async (pag) => {
  await comparar(pag);
  assert.equal(await pag.$eval('#j1 option[value="caba"]', (o) => o.disabled), true);
});
prueba("un rubro sin base explica por qué no hay línea", async (pag) => {
  await comparar(pag, "?j=caba,buenos-aires&r=seguridad_social");
  assert.ok((await pag.textContent("#sinbase")).includes("Sin línea: CABA."));
  assert.equal((await pag.$$(".via")).length, 1);
});
prueba("avisa los cambios bruscos de un rubro", async (pag) => {
  await comparar(pag, "?j=san-luis,salta&r=salud");
  assert.ok((await pag.textContent("#saltos")).includes("San Luis (2024, 2025)."));
  await pag.click('.punto-fila[data-rubro="salud"]');
  assert.equal(await pag.$("#saltos"), null);
});
prueba("se recorre con teclado", async (pag) => {
  await pag.goto(`${raiz}/`);
  await listo(pag);
  await pag.selectOption("#provincia", "salta");
  await pag.press("#provincia", "Tab");
  await pag.keyboard.press("Enter");
  await pag.waitForURL(/provincia\/salta\/\?r=/);
  await listo(pag);
  await pag.waitForSelector(".lista .abierto");
  await pag.focus('.lista [data-rubro="salud"]');
  await pag.keyboard.press("Enter");
  assert.ok((await pag.textContent("#frente")).startsWith("Salud"));
});
prueba("los años se reproducen y se frenan", async (pag) => {
  await ficha(pag, "salta");
  await pag.click(".anio button");
  await pag.waitForFunction(() => document.querySelector("#anio").value === "2018");
  await pag.click(".anio button");
  const a = await pag.inputValue("#anio");
  await pag.waitForTimeout(1300);
  assert.equal(await pag.inputValue("#anio"), a);
}, { sola: true });
const cruces = readFileSync("../datos/procesados/cruces.csv", "utf8").trimEnd().split("\n").slice(1).map((l) => l.split(","));
prueba("gasto y resultados muestra las cifras y los grupos del archivo", async (pag) => {
  for (const tema of ["educacion", "salud", "seguridad"]) {
    await pag.goto(`${raiz}/resultados/?t=${tema}&j=jujuy`);
    await listo(pag);
    await pag.waitForFunction((t) => document.querySelector(`input[value="${t}"]`).checked && document.querySelector("#provincia").value === "jujuy", tema);
    const f = cruces.find((c) => c[0] === tema && c[1] === "jujuy");
    const panel = await pag.textContent(".veredicto");
    assert.ok(panel.includes(pesos(f[2])) && panel.includes(Number(f[3]).toLocaleString("es-AR", { minimumFractionDigits: 1 })), tema);
    for (const grupo of ["mas", "menos"]) {
      const vistas = await pag.$$eval(`#${grupo} [data-j]`, (b) => b.map((x) => x.dataset.j).sort());
      assert.deepEqual(vistas, cruces.filter((c) => c[0] === tema && c[11] === grupo).map((c) => c[1]).sort(), `${tema} ${grupo}`);
    }
    assert.equal((await pag.$$(".provincia")).length, tema === "educacion" ? 23 : 24);
  }
});
prueba("cada provincia muestra sus tres resultados", async (pag) => {
  for (const j of new Set(cruces.map((c) => c[1]))) {
    await pag.goto(`${raiz}/provincia/${j}/`);
    for (const f of cruces.filter((c) => c[1] === j)) {
      const t = await pag.textContent(`[data-tema="${f[0]}"]`);
      if (!f[3]) { assert.ok(t.includes("Sin dato representativo"), `${j} ${f[0]}`); continue; }
      assert.ok(t.includes(pesos(f[2])) && t.includes(Number(f[3]).toLocaleString("es-AR", { minimumFractionDigits: 1 })), `${j} ${f[0]}`);
      assert.equal(!!(await pag.$(`[data-tema="${f[0]}"] .sentencia.buena`)), f[11] === "mas", `${j} ${f[0]}`);
      assert.equal(!!(await pag.$(`[data-tema="${f[0]}"] .sentencia.mala`)), f[11] === "menos", `${j} ${f[0]}`);
      assert.equal((await pag.$$(`[data-tema="${f[0]}"] .tira .propia`)).length, 2);
      assert.equal((await pag.$$(`[data-tema="${f[0]}"] .tira .par`)).length, 10);
    }
    assert.equal((await pag.$$(".anillos figure")).length, 3);
  }
}, { javaScriptEnabled: false });
prueba("Neuquén no tiene lectura en educación", async (pag) => {
  await pag.goto(`${raiz}/resultados/`);
  await listo(pag);
  await pag.selectOption("#provincia", "neuquen");
  assert.ok((await pag.textContent(".veredicto")).includes("Sin dato representativo"));
  await pag.check('input[value="salud"]');
  assert.ok((await pag.textContent(".veredicto")).includes("Sus parecidas"));
  assert.ok(pag.url().endsWith("?t=salud&j=neuquen"));
});
prueba("en las tasas de muertes, arriba es mejor", async (pag) => {
  await pag.goto(`${raiz}/resultados/?t=salud&j=caba`);
  await listo(pag);
  await pag.waitForTimeout(900);
  const alto = (j) => pag.$eval(`.provincia[data-j="${j}"]`, (g) => g.getBoundingClientRect().top);
  assert.ok(await alto("caba") < await alto("corrientes"));
  await pag.locator('.provincia[data-j="corrientes"]').dispatchEvent("click");
  assert.equal(await pag.inputValue("#provincia"), "corrientes");
}, { sola: true });
prueba("las cinco parecidas se ven una por una con las cifras del archivo", async (pag) => {
  const [c, ...fs] = readFileSync("../datos/procesados/cruces.csv", "utf8").trimEnd().split("\n").map((l) => l.split(","));
  const cr = fs.map((f) => Object.fromEntries(c.map((k, i) => [k, f[i]])));
  for (const [t, j] of [["educacion", "jujuy"], ["salud", "neuquen"], ["seguridad", "caba"]]) {
    await pag.goto(`${raiz}/resultados/?t=${t}&j=${j}`);
    await listo(pag);
    await pag.click(".una-por-una summary");
    const yo = cr.find((f) => f.tema === t && f.jurisdiccion === j);
    const esperado = [j, ...yo.parecidas.split(" ")].map((x) => cr.find((f) => f.tema === t && f.jurisdiccion === x)).sort((a, b) => a.gasto - b.gasto).map((f) => pesos(f.gasto));
    assert.deepEqual(await pag.$$eval(".una-por-una tbody tr td:nth-child(2)", (x) => x.map((e) => e.textContent)), esperado, `${t} ${j}`);
    assert.equal(await pag.textContent(".una-por-una .esta td"), pesos(yo.gasto));
  }
});
prueba("los veredictos no se contradicen con sus cifras", async (pag) => {
  for (const f of cruces.filter((c) => c[3])) {
    await pag.goto(`${raiz}/provincia/${f[1]}/`);
    const v = await pag.textContent(`[data-tema="${f[0]}"] .sentencia`);
    const sube = f[0] === "educacion" ? 1 : -1;
    if (/ mejor/.test(v)) assert.ok(sube * (f[3] - f[8]) > 0, `${f[1]} ${f[0]}: ${v}`);
    if (/ peor/.test(v)) assert.ok(sube * (f[3] - f[8]) < 0, `${f[1]} ${f[0]}: ${v}`);
    if (/Gasta más/.test(v)) assert.ok(f[2] / f[7] > 1.0999, `${f[1]} ${f[0]}: ${v}`);
    if (/Gasta menos/.test(v)) assert.ok(f[2] / f[7] < 0.9001, `${f[1]} ${f[0]}: ${v}`);
  }
}, { javaScriptEnabled: false });
prueba("la portada lleva a un rubro y la verificación se abre sola", async (pag) => {
  await pag.goto(`${raiz}/`);
  await listo(pag);
  await pag.selectOption("#provincia", "salta");
  await pag.click('.cartel a:has-text("Salud")');
  await pag.waitForSelector('.lista [data-rubro="salud"][aria-pressed="true"]');
  assert.ok((await pag.textContent(".detalle")).includes(pesos(ind.get("funcion/salud/salta/2025").por_habitante)));
  await pag.click('a[href="#verificar"]');
  await pag.waitForSelector("#verificar[open] table");
});
prueba("nada para tocar mide menos de 44 px en el celular", async (pag) => {
  for (const r of ["/", "/provincia/salta/", "/provincia/buenos-aires/", "/comparar/?j=caba,salta", "/resultados/"]) {
    await pag.goto(raiz + r);
    await listo(pag);
    await pag.waitForFunction(() => !document.querySelector(".cargando"));
    const chicos = await pag.$$eval("main button:not(.enlace), main .boton, main select, main summary, main fieldset label", (es) => es.filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 43.5).map((e) => e.textContent.slice(0, 30)));
    assert.deepEqual(chicos, [], r);
  }
}, { viewport: { width: 360, height: 780 } });
// Buenos Aires tiene una sección más, la de sus municipios
prueba("la ficha es corta en el celular y completa en la compu", async (pag) => {
  for (const j of jids) {
    await ficha(pag, j);
    await pag.waitForFunction(() => !document.querySelector(".cargando"));
    const alto = await pag.evaluate(() => document.documentElement.scrollHeight / innerHeight);
    assert.ok(alto < (j === "buenos-aires" ? 9 : 8.5), `${j}: ${alto.toFixed(1)} pantallas`);
  }
  assert.ok(await pag.isVisible("#frente") && !(await pag.isVisible("#evolucion")));
  await pag.check('input[value="evolucion"]');
  assert.ok(await pag.isVisible("#evolucion") && !(await pag.isVisible("#frente")));
  assert.equal(await pag.isVisible(".fuentes .plegable li"), false);
  await pag.click(".fuentes .plegable > summary");
  assert.ok(await pag.isVisible(".fuentes .plegable li"));
  await pag.click('[data-tema="salud"] .plegable > summary');
  assert.ok(await pag.isVisible('[data-tema="salud"] .tira'));
  assert.equal(await pag.isVisible('[data-tema="seguridad"] .tira'), false);
  await pag.setViewportSize({ width: 1200, height: 900 });
  for (const s of ["#frente", "#evolucion", '[data-tema="seguridad"] .tira', ".fuentes .plegable li"]) assert.ok(await pag.isVisible(s), s);
}, { viewport: { width: 360, height: 780 } });
prueba("las demás páginas son cortas en el celular y completas en la compu", async (pag) => {
  const DETALLE = { "/": ".fuentes .plegable li", "/comparar/?j=caba,salta": "#evolucion", "/resultados/": ".cuidado li", "/metodologia/": ".cita" };
  for (const [r, s] of Object.entries(DETALLE)) {
    await pag.setViewportSize({ width: 360, height: 780 });
    await pag.goto(raiz + r);
    await listo(pag);
    await pag.waitForFunction(() => !document.querySelector(".cargando"));
    const alto = await pag.evaluate(() => document.documentElement.scrollHeight / innerHeight);
    assert.ok(alto < 6.5, `${r}: ${alto.toFixed(1)} pantallas`);
    assert.equal(await pag.isVisible(s), false, r);
    await pag.setViewportSize({ width: 1200, height: 900 });
    for (const x of [s, ".fuentes .plegable li"]) assert.ok(await pag.isVisible(x), `${r} ${x}`);
  }
  await pag.setViewportSize({ width: 360, height: 780 });
  await pag.goto(`${raiz}/`);
  await listo(pag);
  assert.equal(await pag.locator(".cartel li a:visible").count(), 5);
  await pag.click(".ver-resto");
  assert.equal(await pag.locator(".cartel li a:visible").count(), 9);
  for (const r of ["/metodologia/", "/"]) {
    await pag.goto(raiz + r);
    await pag.click(".pie a[href$='#fuentes']");
    await pag.waitForSelector(".fuentes .plegable[open] li", { timeout: 5000 });
  }
});
prueba("la página de método responde dudas con cifras de los datos", async (pag) => {
  await pag.goto(raiz + "/metodologia/#caba-y-provincia");
  await pag.waitForSelector("#caba-y-provincia[open] table");
  const texto = await pag.textContent("#caba-y-provincia");
  for (const j of ["caba", "buenos-aires"]) assert.ok(texto.includes(pesos(ind.get(`funcion/total/${j}/2025`).por_habitante)), j);
  assert.ok(texto.includes(pesos(ind.get("economica/tributarios_provinciales/caba/2025").por_habitante)));
  assert.equal(await pag.isVisible("#cero p"), false);
  await pag.click("#ejemplo summary");
  assert.equal(await pag.locator("#ejemplo tbody tr").count(), 6);
  for (const h of await pag.$$eval(".indice a", (as) => as.map((x) => x.hash))) assert.ok(await pag.$(h), h);
  await pag.click('#ranking summary');
  await pag.click('#ranking a[href="#cruces"]');
});
prueba("la provincia elegida se mantiene al cambiar de página", async (pag) => {
  await pag.goto(raiz + "/");
  await listo(pag);
  await pag.selectOption("#provincia", "salta");
  await pag.click(".cabecera nav a >> nth=0");
  await pag.waitForSelector(".punto-fila");
  assert.deepEqual([await pag.inputValue("#j0"), await pag.inputValue("#j1")], ["salta", "buenos-aires"]);
  await pag.click(".cabecera nav a >> nth=1");
  await listo(pag);
  await pag.waitForFunction(() => document.querySelector("#provincia").value === "salta");
  await pag.goto(raiz + "/resultados/?t=salud&j=jujuy");
  await listo(pag);
  await pag.waitForFunction(() => document.querySelector("#provincia").value === "jujuy");
  await pag.click(".marca");
  await listo(pag);
  await pag.waitForFunction(() => document.querySelector("#provincia").value === "salta");
  await ficha(pag, "chubut");
  assert.equal(await pag.textContent("#cien"), "De cada $100 que gasta Chubut, en 2025");
  await pag.click("text=Otra provincia");
  await listo(pag);
  await pag.waitForFunction(() => document.querySelector("#provincia").value === "chubut");
});
prueba("el paso entre páginas es suave, salvo que se pida menos movimiento", async (pag, ctx) => {
  await ctx.addInitScript(() => addEventListener("pagereveal", (e) => { window.__suave = !!e.viewTransition; }));
  for (const [reducedMotion, suave] of [["no-preference", true], ["reduce", false]]) {
    await pag.emulateMedia({ reducedMotion });
    await pag.goto(raiz + "/");
    await listo(pag);
    await pag.click(".acciones .principal");
    await pag.waitForSelector(".cartel-ancho");
    assert.equal(await pag.evaluate(() => window.__suave), suave, reducedMotion);
  }
}, { sola: true });
const externos = (pag, sel) => pag.$$eval(sel, (as) => as.map((x) => x.href).filter((h) => !h.startsWith(location.origin)));
prueba("cada gráfico y cada página enlazan a su fuente", async (pag) => {
  for (const r of ["/", "/comparar/?j=caba,salta", "/resultados/", "/metodologia/", "/provincia/salta/", "/provincia/neuquen/"]) {
    await pag.goto(raiz + r);
    await listo(pag);
    await pag.waitForFunction(() => !document.querySelector(".cargando"));
    assert.ok((await externos(pag, ".fuentes li > a")).length >= 3, r);
    const sueltos = await pag.$$eval(".panel", (ps) => ps.filter((x) => x.querySelector("svg:not(.atencion)") && !x.querySelector(".fuente a")).map((x) => x.textContent.slice(0, 60)));
    assert.deepEqual(sueltos, [], r);
  }
  await pag.goto(raiz + "/provincia/salta/");
  await listo(pag);
  await pag.locator('label:has-text("De dónde sale")').click();
  assert.ok((await externos(pag, "section:has(#cien) .fuente a"))[0].includes("serie_aif"));
});
prueba("las celdas para verificar son las de la planilla", async (pag) => {
  const montos = new Map(readFileSync("../datos/procesados/montos.csv", "utf8").trimEnd().split("\n").map((l) => l.split(",")).map((m) => [`${m[0]}/${m[1]}/${m[6]}/${m[8]}`, m]));
  for (const j of jids) {
    await pag.goto(`${raiz}/provincia/${j}/`);
    const vistas = await pag.$$eval("#verificar [data-celda]", (trs) => trs.map((x) => [x.dataset.celda, x.cells[2].textContent, x.dataset.hoja]));
    assert.ok(vistas.length > 35, j);
    for (const [c, monto, hoja] of vistas) {
      const m = montos.get(`${j}/${j === "la-pampa" ? 2024 : 2025}/${c}`);
      assert.ok(m && m[7] === hoja, `${j} ${c}`);
      assert.equal(monto, Number(m[4]).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), `${j} ${c}`);
    }
  }
}, { javaScriptEnabled: false });
prueba("los municipios bonaerenses van aparte y con las cifras del informe", async (pag) => {
  const mun = readFileSync("../datos/procesados/municipios_buenos_aires.csv", "utf8").trimEnd().split("\n").map((l) => l.split(",")).filter((m) => m[1] === "2025" && !["total", "servicios_sociales"].includes(m[0]));
  await pag.goto(`${raiz}/provincia/buenos-aires/`);
  const vistas = Object.fromEntries(await pag.$$eval("[data-municipal]", (ls) => ls.map((l) => [l.dataset.municipal, l.querySelector("b").textContent])));
  assert.deepEqual(vistas, Object.fromEntries(mun.map((m) => [m[0], dos(m[3])])));
  assert.ok((await pag.textContent("section:has(#municipios)")).includes("$666.940 por habitante"));
  assert.ok((await externos(pag, "section:has(#municipios) .fuente a"))[0].includes("ec.gba.gov.ar"));
  await pag.goto(`${raiz}/provincia/salta/`);
  assert.equal(await pag.$("#municipios"), null);
}, { javaScriptEnabled: false });
prueba("sin JavaScript las fichas muestran sus datos", async (pag) => {
  await pag.goto(`${raiz}/provincia/formosa/`);
  assert.ok((await pag.textContent(".grande")).startsWith("$4.383.133"));
  assert.ok((await pag.$$(".torta path")).length >= 8);
  await pag.goto(`${raiz}/`);
  assert.equal((await pag.$$(".todas a")).length, 24);
}, { javaScriptEnabled: false });
prueba("todos los links internos existen", async (pag) => {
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
prueba("las imágenes para redes están al día", async () => {
  const v = JSON.parse(readFileSync("public/og/valores.json", "utf8"));
  for (const j of jids) {
    const anio = j === "la-pampa" ? 2024 : 2025;
    assert.equal(v[j], `${anio} ${pesos(ind.get(`funcion/total/${j}/${anio}`).por_habitante)}`, "correr npm run imagenes");
  }
});

const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const PAGINAS = ["/", "/comparar/?j=caba,buenos-aires,formosa,la-pampa", "/provincia/buenos-aires/", "/provincia/caba/", "/provincia/la-pampa/", "/resultados/", "/metodologia/"];
for (const [tema, ancho] of [["light", 1200], ["dark", 1200], ["light", 360], ["dark", 360]]) {
  prueba(`accesibilidad y ancho: ${tema}, ${ancho}px`, async (pag) => {
    for (const p of PAGINAS) {
      await pag.goto(raiz + p);
      if (p.includes("comparar")) await pag.waitForSelector(".punto-fila");
      else await listo(pag);
      const sobra = await pag.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(sobra <= 0, `${p} se desborda ${sobra}px`);
      await pag.evaluate(axe);
      const v = await pag.evaluate(async () => (await axe.run()).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.html.slice(0, 140)).join(" | ")}`));
      assert.deepEqual(v, [], p);
    }
  }, { colorScheme: tema, viewport: { width: ancho, height: 800 } });
}
await Promise.all([1, 2, 3].map(async () => { while (cola.length) await cola.shift()(); }));
for (const p of solas) await p();
if (process.env.CAPTURAS) for (const [n, p, w, tema] of [["resultados", "/resultados/", 1200, "light"], ["resultados-salud", "/resultados/?t=salud&j=mendoza", 1200, "dark"], ["resultados-movil", "/resultados/?t=seguridad&j=salta", 360, "light"], ["inicio-movil", "/", 360, "light"], ["inicio-oscuro", "/", 1200, "dark"], ["cuatro", "/comparar/?j=caba,buenos-aires,formosa,salta&r=salud", 1200, "light"], ["ficha-oscura", "/provincia/caba/", 1200, "dark"], ["inicio", "/", 1200, "light"], ["comparar", "/comparar/", 1200, "light"], ["ficha-media", "/provincia/salta/", 768, "light"], ["comparar-movil", "/comparar/?j=caba,buenos-aires,formosa,la-pampa", 360, "dark"], ["ficha", "/provincia/buenos-aires/", 1200, "light"], ["ficha-movil", "/provincia/la-pampa/", 360, "light"], ["metodologia", "/metodologia/", 1200, "light"]]) {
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
