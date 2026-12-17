# Builds the Microsoft Store package: app\MeteorTreasure.msix
# Run from the app folder:  npm run msix
# Needs the Windows SDK (for makeappx.exe) - install "Windows SDK" from Visual Studio Installer.
$ErrorActionPreference = 'Stop'
$app   = Split-Path $PSScriptRoot -Parent
$exe   = Join-Path $app 'src-tauri\target\release\meteor-treasure.exe'
$stage = Join-Path $app 'msix\build'
$out   = Join-Path $app 'MeteorTreasure.msix'

if (-not (Test-Path $exe)) { throw "Build the game first: npm run windows  (missing $exe)" }

# find makeappx.exe in the newest Windows SDK
$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1
if (-not $makeappx) { throw 'makeappx.exe not found - install the Windows SDK.' }

Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item $stage -ItemType Directory | Out-Null
Copy-Item $exe $stage
Copy-Item (Join-Path $app 'msix\AppxManifest.xml') $stage
Copy-Item (Join-Path $app 'msix\Assets') (Join-Path $stage 'Assets') -Recurse

Remove-Item $out -Force -ErrorAction SilentlyContinue
& $makeappx.FullName pack /d $stage /p $out /o
if ($LASTEXITCODE -ne 0) { throw 'makeappx failed' }
Write-Host "Done: $out  (upload this in Partner Center > Packages; the Store signs it for you)"
