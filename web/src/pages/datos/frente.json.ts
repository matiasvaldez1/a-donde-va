import { frente } from "../../lib/datos";
export const GET = () => new Response(JSON.stringify(frente()), { headers: { "Content-Type": "application/json" } });
