import { useEffect, useRef, useState } from "preact/hooks";
import type { Paquete } from "../lib/tipos";

/** Anima una lista de números hacia su nuevo valor. Respeta la preferencia de menos movimiento. */
export function useAnimados(meta: number[], ms = 450) {
  const [actual, setActual] = useState(meta);
  const desde = useRef(meta);
  const clave = meta.join();
  useEffect(() => {
    const inicio = desde.current.length === meta.length ? desde.current : meta.map(() => 0);
    if (inicio.join() === clave) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      desde.current = meta;
      setActual(meta);
      return;
    }
    let cuadro = 0;
    const t0 = performance.now();
    const paso = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      const s = 1 - (1 - k) ** 3;
      desde.current = k === 1 ? meta : inicio.map((v, i) => v + (meta[i] - v) * s);
      setActual(desde.current);
      if (k < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [clave]);
  return actual.length === meta.length ? actual : meta;
}

/** La última provincia elegida, para no volver a preguntarla en cada página. Se borra al cerrar la pestaña. */
export function recordar(j: string) {
  try { sessionStorage.setItem("provincia", j); } catch { /* sin permiso para guardar, no se recuerda */ }
}
export function recordada(js: { id: string }[]) {
  try { return js.find((j) => j.id === sessionStorage.getItem("provincia"))?.id ?? null; } catch { return null; }
}

export function useAncho(inicial = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(inicial);
  useEffect(() => {
    const el = ref.current!;
    const medir = () => el.clientWidth && setAncho(el.clientWidth);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, ancho] as const;
}

export function usePaquete(url: string, inicial: Paquete | null) {
  const [p, setP] = useState(inicial);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  useEffect(() => {
    fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d: Paquete) => { setP(d); setEstado("listo"); })
      .catch(() => setEstado("error"));
  }, []);
  return [p, estado] as const;
}
