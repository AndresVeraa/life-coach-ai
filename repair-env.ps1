#requires -Version 5.1
<#
  repair-env.ps1
  Repara entorno NativeWind/Tailwind en Expo 54 + React 19

  Qué hace:
  1) Cierra procesos residuales de node.exe
  2) Limpia caches y builds locales
  3) Reinstala dependencias clave con --legacy-peer-deps
  4) Verifica físicamente el plugin nativewind/babel
  5) Reinicia Metro con cache limpia

  Uso:
    powershell -ExecutionPolicy Bypass -File .\repair-env.ps1
#>

$ErrorActionPreference = 'Stop'

function Write-Step {
  param([string]$Message)
  Write-Host "`n=== $Message ===" -ForegroundColor Cyan
}

function Remove-IfExists {
  param([string]$Path)

  if (Test-Path -LiteralPath $Path) {
    Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Eliminado: $Path" -ForegroundColor Yellow
  } else {
    Write-Host "[SKIP] No existe: $Path" -ForegroundColor DarkGray
  }
}

try {
  Write-Step "1) Cerrando procesos residuales de Node"
  $nodeProcesses = Get-Process node -ErrorAction SilentlyContinue
  if ($null -ne $nodeProcesses) {
    $nodeProcesses | Stop-Process -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] Procesos node.exe detenidos" -ForegroundColor Green
  } else {
    Write-Host "[SKIP] No hay procesos node.exe activos" -ForegroundColor DarkGray
  }

  Write-Step "2) Limpieza profunda de caches y builds"
  Remove-IfExists ".expo"
  Remove-IfExists "node_modules/.cache"
  Remove-IfExists "android/app/build"
  Remove-IfExists "android/build"

  Write-Step "3) Reinstalación limpia de NativeWind/Tailwind"
  npm uninstall nativewind tailwindcss postcss autoprefixer
  npm install nativewind@^4.0.0 tailwindcss@^3.4.0 postcss autoprefixer --save --legacy-peer-deps

  Write-Step "4) Verificación física de nativewind/babel"
  $pluginPath = ".\node_modules\nativewind\babel.js"
  if (Test-Path $pluginPath) {
    Write-Host "[OK] Plugin encontrado: $pluginPath" -ForegroundColor Green
  } else {
    throw "[ERROR] No se encontró $pluginPath. Revisa npm install y el lockfile."
  }

  Write-Step "5) Limpiando cache npm y arrancando Metro"
  npm cache clean --force
  npx expo start -c
}
catch {
  Write-Host "`n[FAIL] Reparación interrumpida: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
