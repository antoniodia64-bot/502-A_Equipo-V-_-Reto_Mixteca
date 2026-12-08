<#
.SYNOPSIS
  Crea una copia de demostración del juego con un contenido exportado por el editor (E4, FUE-018).

.DESCRIPTION
  Copia solo los archivos del juego (index.html, css/ y js/) a una carpeta aparte y reemplaza en la COPIA
  js/contenido.js por el archivo exportado. El repositorio no se modifica.
  Antes de copiar, valida el contenido exportado con js/validacion.js (si Node.js está instalado).
  Con -Abrir, abre la copia en una ventana de incógnito de Google Chrome, para que la demo empiece sin avance
  guardado (Chrome comparte el localStorage entre todos los archivos abiertos con doble clic).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File herramientas\preparar_demo.ps1 -Contenido "$env:USERPROFILE\Downloads\contenido.js" -Abrir
#>
param(
  [Parameter(Mandatory = $true)] [string] $Contenido,
  [string] $Destino = (Join-Path ([Environment]::GetFolderPath("Desktop")) "demo_reto_mixteca"),
  [switch] $Reemplazar,
  [switch] $Abrir
)
$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $PSScriptRoot

if (-not (Test-Path -LiteralPath $Contenido -PathType Leaf)) { throw "No existe el archivo de contenido: $Contenido" }
$Contenido = (Resolve-Path -LiteralPath $Contenido).Path
$texto = Get-Content -LiteralPath $Contenido -Raw -Encoding UTF8
if ($texto -notmatch "var CONTENIDO\s*=") { throw "El archivo no parece un contenido exportado por el editor (falta 'var CONTENIDO =')." }

# Validar con las mismas reglas del editor (RN-004, ERR-005, ERR-006), si hay Node.js
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
  $js = "const V=require(process.argv[1]); const c=require(process.argv[2]); const r=V.validar(c);" +
        "console.log(JSON.stringify({version:c.version, valido:r.valido, errores:r.errores.map(e=>e.mensaje)}));"
  $salida = & $node.Source -e $js (Join-Path $raiz "js\validacion.js") $Contenido
  $r = $salida | ConvertFrom-Json
  if (-not $r.valido) { $r.errores | ForEach-Object { Write-Host "  $_" }; throw "El contenido exportado no es válido; no se creó la copia." }
  Write-Host "Contenido válido, versión $($r.version)."
} else {
  Write-Host "Aviso: Node.js no está instalado; no se validó el contenido antes de copiarlo."
}

if (Test-Path -LiteralPath $Destino) {
  if (-not $Reemplazar) { throw "La carpeta $Destino ya existe. Usa -Reemplazar para borrarla y crearla de nuevo, o indica otro -Destino." }
  if (-not (Test-Path -LiteralPath (Join-Path $Destino "LEEME_DEMO.txt"))) { throw "La carpeta $Destino no es una copia de demostración (falta LEEME_DEMO.txt); no se borra." }
  Remove-Item -LiteralPath $Destino -Recurse -Force
}

New-Item -ItemType Directory -Path $Destino | Out-Null
Copy-Item -LiteralPath (Join-Path $raiz "index.html") -Destination $Destino
Copy-Item -LiteralPath (Join-Path $raiz "css") -Destination $Destino -Recurse
Copy-Item -LiteralPath (Join-Path $raiz "js") -Destination $Destino -Recurse
Copy-Item -LiteralPath $Contenido -Destination (Join-Path $Destino "js\contenido.js") -Force

$version = if ($texto -match 'version"?\s*:\s*"(\d+\.\d+)"') { $Matches[1] } else { "?" }
@"
Copia de demostración de Reto Mixteca (no es el repositorio).
Creada el $(Get-Date -Format "yyyy-MM-dd HH:mm") con el contenido: $Contenido
Versión de contenido: $version (se ve en el encabezado del juego).
Para la demo, abre index.html en una ventana de incógnito de Chrome.
"@ | Set-Content -LiteralPath (Join-Path $Destino "LEEME_DEMO.txt") -Encoding UTF8

$indice = Join-Path $Destino "index.html"
Write-Host "Copia de demostración creada en: $Destino (contenido $version)."
if ($Abrir) {
  $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
              "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  $url = ([Uri]$indice).AbsoluteUri
  if ($chrome) { Start-Process -FilePath $chrome -ArgumentList "--incognito", $url } else { Start-Process $indice }
}
