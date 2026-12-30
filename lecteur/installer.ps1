# Installe le lecteur sur le PC de l'agence : verifie Claude Code et sa connexion, copie les
# fichiers, puis lance le lecteur maintenant et a chaque ouverture de Windows.
# Sans accents : voir lecteur.ps1.
$ErrorActionPreference = 'Stop'
$natif = Join-Path $env:USERPROFILE '.local\bin\claude.exe'
function Find-Claude {
  if (Test-Path $natif) { return $natif }
  $c = Get-Command claude -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($c) { return $c.Source }
}

$claude = Find-Claude
if (-not $claude) {
  Write-Host "Claude Code n'est pas installe sur ce PC."
  if ((Read-Host "L'installer maintenant depuis claude.ai ? (o/n)") -notmatch '^[oO]') { return }
  Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression
  $claude = Find-Claude
  if (-not $claude) { Write-Host "Claude Code reste introuvable. Fermez cette fenetre et relancez installer.cmd."; return }
}

# Une cle API passerait avant l'abonnement.
foreach ($v in 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN') { Remove-Item "Env:$v" -ErrorAction SilentlyContinue }
& $claude auth status | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Host "Connectez-vous dans le navigateur avec le compte Claude du gerant (abonnement payant)."
  & $claude auth login
  & $claude auth status | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Host "Connexion non terminee. Relancez installer.cmd."; return }
}

$dossier = Join-Path $env:USERPROFILE 'AutoRepar-lecteur'
New-Item -ItemType Directory -Force $dossier | Out-Null
foreach ($f in 'lecteur.ps1', 'consigne.txt', 'sites.txt') { Copy-Item (Join-Path $PSScriptRoot $f) $dossier -Force }
$script = Join-Path $dossier 'lecteur.ps1'

Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like "*$script*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

$l = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Startup')) 'Lecteur AUTO REPAR.lnk'))
$l.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$l.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`""
$l.WorkingDirectory = $dossier
$l.WindowStyle = 7
$l.Save()
Start-Process $l.TargetPath -ArgumentList $l.Arguments -WindowStyle Hidden
Write-Host "C'est pret : le bouton de la page des contrats fonctionne sur ce PC."
