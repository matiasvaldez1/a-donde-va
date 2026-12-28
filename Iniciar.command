#!/bin/bash
salir() { echo; read -n 1 -s -r -p "Apretá una tecla para terminar."; echo; exit 1; }
bajar_node() {
  echo "Bajalo de https://nodejs.org/es/download e instalalo con las opciones que trae."
  echo "Después cerrá esta ventana y volvé a abrir Iniciar.command."
  salir
}

cd "$(dirname "$0")/web" 2>/dev/null && [ -f package.json ] || { echo 'Falta la carpeta "web" al lado de este archivo.'; salir; }

if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo "Falta instalar Node.js 24 o más nuevo."
  bajar_node
fi
if ! node -e 'process.exit(+process.versions.node.split(".")[0] >= 24 ? 0 : 1)'; then
  echo "Tu versión de Node.js es vieja ($(node --version)). Hace falta la 24 o más nueva."
  bajar_node
fi

if [ ! -f node_modules/.listo ]; then
  echo "Preparando el sitio. Solo pasa la primera vez y necesita internet."
  echo
  npm ci --no-audit --no-fund || { echo; echo "No se pudo preparar el sitio. Revisá la conexión a internet y volvé a probar."; salir; }
  touch node_modules/.listo
fi

echo
echo "El sitio se abre solo en el navegador."
echo "Si no se abre, entrá a http://localhost:4321/a-donde-va/"
echo "Para cerrarlo, cerrá esta ventana."
echo
npm run dev -- --open || { echo; echo "El sitio no pudo abrirse. El motivo figura arriba."; echo "Si ya lo tenías abierto en otra ventana, cerrala y volvé a probar."; salir; }
