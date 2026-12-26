import { paquete } from "../../lib/datos";
export const GET = () => new Response(JSON.stringify(paquete()), { headers: { "Content-Type": "application/json" } });
