import type { APIRoute } from "astro";
import { leerCsv } from "../../lib/datos";
import { DESCARGAS } from "../../lib/descargas";
export const getStaticPaths = () => DESCARGAS.map(([archivo]) => ({ params: { archivo } }));
export const GET: APIRoute = ({ params }) =>
  new Response(leerCsv(`${params.archivo}.csv`), { headers: { "Content-Type": "text/csv; charset=utf-8" } });
