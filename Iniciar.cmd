@echo off
setlocal
title A donde va
cd /d "%~dp0web" 2>nul
if errorlevel 1 goto sincarpeta
if not exist package.json goto sincarpeta

where node >nul 2>nul
if errorlevel 1 goto sinnode
node -e "process.exit(+process.versions.node.split('.')[0] >= 24 ? 0 : 1)"
if errorlevel 1 goto nodeviejo
where npm >nul 2>nul
if errorlevel 1 goto sinnode

if exist node_modules\.listo goto abrir
echo Preparando el sitio. Solo pasa la primera vez y necesita internet.
echo.
call npm ci --no-audit --no-fund
if errorlevel 1 goto sininstalar
echo listo> node_modules\.listo

:abrir
echo.
echo El sitio se abre solo en el navegador.
echo Si no se abre, entra a http://localhost:4321/a-donde-va/
echo Para cerrarlo, cerra esta ventana.
echo.
call npm run dev -- --open
if errorlevel 1 goto sinabrir
goto fin

:sincarpeta
echo Falta la carpeta "web" al lado de este archivo.
echo Si bajaste un ZIP, primero descomprimilo entero: clic derecho, "Extraer todo".
goto pausa

:sinnode
echo Falta instalar Node.js 24 o mas nuevo.
goto bajarnode

:nodeviejo
echo Tu version de Node.js es vieja. Hace falta la 24 o mas nueva. Tenes esta:
node --version

:bajarnode
echo Bajalo de https://nodejs.org/es/download e instalalo con las opciones que trae.
echo Despues cerra esta ventana y volve a abrir Iniciar.cmd.
goto pausa

:sininstalar
echo.
echo No se pudo preparar el sitio. Revisa la conexion a internet y volve a probar.
goto pausa

:sinabrir
echo.
echo El sitio no pudo abrirse. El motivo figura arriba.
echo Si ya lo tenias abierto en otra ventana, cerrala y volve a probar.

:pausa
echo.
pause
exit /b 1

:fin
endlocal
