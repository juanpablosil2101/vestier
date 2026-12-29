# Conecta esta carpeta con el repositorio sin cambiar ningun archivo. Ejecutar dentro de Admin\Vestier.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Test-Path .git)) { git init -b main; git remote add origin https://github.com/juanpablosil2101/vestier.git }
git fetch origin
git reset origin/main
git branch --set-upstream-to=origin/main main
git status --short
npm install --ignore-scripts
