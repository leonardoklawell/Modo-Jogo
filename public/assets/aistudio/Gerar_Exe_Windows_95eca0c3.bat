@echo off
chcp 65001 >nul
title Controle de Gastos ADM - Gerar Executavel Windows (.exe)
cd /d "%~dp0"

echo ============================================================
echo   Controle de Gastos ADM - Gerador de .exe
echo ============================================================
echo.

where node >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERRO] Node.js nao foi encontrado neste computador.
  echo Baixe e instale a versao LTS em: https://nodejs.org
  pause
  exit /b 1
)

where npm >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERRO] npm nao foi encontrado neste computador.
  echo Reinstale o Node.js LTS em: https://nodejs.org
  pause
  exit /b 1
)

set "NEED_INSTALL=0"
node -e "const fs=require('fs'),p=JSON.parse(fs.readFileSync('package.json','utf8'));const deps=[].concat(Object.keys(p.dependencies?p.dependencies:{}),Object.keys(p.devDependencies?p.devDependencies:{}));const miss=deps.filter(function(d){return !fs.existsSync('node_modules/'+d+'/package.json')});if(miss.length){console.log('[INFO] Dependencias ausentes:',miss.join(', '));process.exit(1)}"
if errorlevel 1 set "NEED_INSTALL=1"

if "%NEED_INSTALL%"=="1" (
  echo [1/3] Instalando dependencias do projeto...
  call npm install --legacy-peer-deps
  if errorlevel 1 (
    echo.
    echo [ERRO] Falha ao instalar dependencias do projeto.
    pause
    exit /b 1
  )
) else (
  echo [1/3] Dependencias do projeto ja instaladas. Pulando npm install.
)

set "NEED_ELECTRON=0"
if not exist "node_modules\electron\package.json" set "NEED_ELECTRON=1"
if not exist "node_modules\electron-builder\package.json" set "NEED_ELECTRON=1"

if "%NEED_ELECTRON%"=="1" (
  echo.
  echo [2/3] Instalando Electron e electron-builder...
  call npm install --no-save --legacy-peer-deps electron electron-builder
  if errorlevel 1 (
    echo.
    echo [ERRO] Falha ao instalar Electron e electron-builder.
    pause
    exit /b 1
  )
) else (
  echo [2/3] Electron e electron-builder ja instalados. Pulando etapa.
)

if not exist "node_modules\@esbuild\win32-x64\esbuild.exe" (
  if exist "node_modules\esbuild\install.js" (
    echo [2/3] Verificando binario do esbuild...
    call node "node_modules\esbuild\install.js"
  )
)

if not exist "node_modules\electron\dist\electron.exe" (
  if exist "node_modules\electron\install.js" (
    echo [2/3] Baixando binario do Electron...
    call node "node_modules\electron\install.js"
    if errorlevel 1 (
      echo.
      echo [ERRO] Falha ao baixar o binario do Electron.
      pause
      exit /b 1
    )
  )
)

echo.
echo [3/3] Compilando e gerando Controle-de-Gastos-ADM.exe na pasta release\ ...
set "CSC_IDENTITY_AUTO_DISCOVERY=false"
call node "scripts\build-exe.mjs"
if errorlevel 1 (
  echo.
  echo [ERRO] Nao foi possivel gerar o arquivo .exe.
  pause
  exit /b 1
)

echo.
echo [OK] Executavel gerado com sucesso em: "release\Controle-de-Gastos-ADM.exe"
if exist "release" start "" "%~dp0release"
pause
