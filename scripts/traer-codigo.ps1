# Trae el codigo de GitHub a esta carpeta (Admin\Vestier) y deja todo listo para trabajar.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (Test-Path .git) {
    git pull --ff-only origin main
} else {
    git init -b main
    git remote add origin https://github.com/juanpablosil2101/vestier.git
    git fetch origin
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo leer GitHub. Revisa la conexion.' }
    git reset --hard origin/main
    git branch --set-upstream-to=origin/main main
}
if ($LASTEXITCODE -ne 0) { throw 'Git no pudo actualizar. No se cambio nada mas.' }
npm install --ignore-scripts
Write-Host 'Listo. Para verla en local: npm run dev'
