import { liviano, paquete } from "../../lib/datos";
import { RUBROS } from "../../lib/rubros";
const p = liviano(paquete({ rubros: RUBROS.map((r) => r.id) }), ["habitante", "cada100", "real", "estado"]);
export const GET = () => new Response(JSON.stringify(p), { headers: { "Content-Type": "application/json" } });
