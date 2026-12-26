import { TEXTO_ESTADO, type Estado } from "./tipos";

export interface Linea { nombre: string; color: string; valores: (number | null)[]; estados: Estado[] }
interface Opciones { anios: number[]; lineas: Linea[]; formato: (v: number) => string; eje: (v: number) => string; titulo: string }

const NS = "http://www.w3.org/2000/svg";
const ALTO = 280;

function svg(tipo: string, attrs: Record<string, string | number>, padre?: Element) {
  const el = document.createElementNS(NS, tipo);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  padre?.append(el);
  return el;
}

function paso(max: number) {
  const bruto = max / 4;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto)!;
}

const observadores = new WeakMap<Element, ResizeObserver>();

export function dibujarLineas(caja: HTMLElement, op: Opciones) {
  observadores.get(caja)?.disconnect();
  let ancho = 0;
  const obs = new ResizeObserver(() => {
    if (caja.clientWidth && caja.clientWidth !== ancho) {
      ancho = caja.clientWidth;
      pintar(caja, ancho, op);
    }
  });
  observadores.set(caja, obs);
  obs.observe(caja);
}

function pintar(caja: HTMLElement, ancho: number, { anios, lineas, formato, eje, titulo }: Opciones) {
  const max = Math.max(...lineas.flatMap((l) => l.valores.map((v) => v ?? 0)), 1);
  const p = paso(max);
  const tope = Math.ceil(max / p) * p;
  const m = { izq: 52, der: 16, sup: 12, inf: 28 };
  const x = (i: number) => m.izq + (i * (ancho - m.izq - m.der)) / (anios.length - 1);
  const y = (v: number) => m.sup + (1 - v / tope) * (ALTO - m.sup - m.inf);

  const s = svg("svg", {
    viewBox: `0 0 ${ancho} ${ALTO}`, height: ALTO, role: "group", tabindex: 0,
    "aria-label": `${titulo}. Usá las flechas para recorrer los años; la tabla de abajo tiene todos los valores.`,
  });
  for (let v = 0; v <= tope + p / 2; v += p) {
    svg("line", { x1: m.izq, x2: ancho - m.der, y1: y(v), y2: y(v), stroke: v ? "var(--linea)" : "var(--eje)" }, s);
    svg("text", { x: m.izq - 8, y: y(v) + 4, "text-anchor": "end" }, s).textContent = eje(v);
  }
  const salto = ancho < 460 ? 2 : 1;
  anios.forEach((a, i) => {
    if (i % salto === 0) svg("text", { x: x(i), y: ALTO - 6, "text-anchor": "middle" }, s).textContent = String(a);
  });
  const guia = svg("line", { y1: m.sup, y2: ALTO - m.inf, stroke: "var(--eje)", visibility: "hidden" }, s);

  for (const l of lineas) {
    let d = "";
    l.valores.forEach((v, i) => {
      if (v !== null) d += `${i && l.valores[i - 1] !== null ? "L" : "M"}${x(i)},${y(v)}`;
    });
    svg("path", { d, fill: "none", stroke: l.color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, s);
    l.valores.forEach((v, i) => {
      if (v === null) return;
      const seguro = l.estados[i] === "informado";
      svg("circle", {
        cx: x(i), cy: y(v), r: 4,
        fill: seguro ? l.color : "var(--fondo)", stroke: seguro ? "var(--fondo)" : l.color, "stroke-width": 2,
      }, s);
    });
  }

  const globo = document.createElement("div");
  globo.className = "globo";
  globo.hidden = true;
  let actual = -1;
  const mostrar = (i: number) => {
    actual = Math.max(0, Math.min(anios.length - 1, i));
    guia.setAttribute("x1", String(x(actual)));
    guia.setAttribute("x2", String(x(actual)));
    guia.setAttribute("visibility", "visible");
    const cab = document.createElement("strong");
    cab.textContent = String(anios[actual]);
    globo.replaceChildren(cab, ...lineas.map((l) => {
      const fila = document.createElement("div");
      const clave = document.createElement("i");
      clave.style.setProperty("--c", l.color);
      const valor = document.createElement("strong");
      const v = l.valores[actual];
      valor.textContent = v === null ? "Sin dato" : formato(v);
      const estado = v === null ? "" : TEXTO_ESTADO[l.estados[actual]];
      fila.append(clave, valor, [l.nombre, estado && `(${estado})`].filter(Boolean).join(" "));
      return fila;
    }));
    globo.hidden = false;
    const izquierda = x(actual) + 12 + globo.offsetWidth > ancho ? x(actual) - 12 - globo.offsetWidth : x(actual) + 12;
    globo.style.left = `${Math.max(0, izquierda)}px`;
  };
  const cerrar = () => {
    globo.hidden = true;
    guia.setAttribute("visibility", "hidden");
  };
  s.addEventListener("pointermove", (e) => {
    const px = (e as PointerEvent).clientX - s.getBoundingClientRect().left;
    mostrar(Math.round(((px - m.izq) / (ancho - m.izq - m.der)) * (anios.length - 1)));
  });
  s.addEventListener("pointerleave", cerrar);
  s.addEventListener("focus", () => mostrar(actual < 0 ? anios.length - 1 : actual));
  s.addEventListener("blur", cerrar);
  s.addEventListener("keydown", (e) => {
    const k = (e as KeyboardEvent).key;
    if (k === "Escape") return cerrar();
    if (k !== "ArrowLeft" && k !== "ArrowRight") return;
    e.preventDefault();
    mostrar(actual + (k === "ArrowRight" ? 1 : -1));
  });
  caja.replaceChildren(s, globo);
}
